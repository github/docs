// Run src/workflows/content-changes-table-comment-cli.ts to test this outside Actions.

import fs from 'node:fs'

import * as github from '@actions/github'
import * as core from '@actions/core'

import walk from 'walk-sync'

import { getContents } from './git-utils'
import { retryingGithub } from '@/workflows/github'
import getApplicableVersions from '@/versions/lib/get-applicable-versions'
import nonEnterpriseDefaultVersion from '@/versions/lib/non-enterprise-default-version'
import { allVersionShortnames } from '@/versions/lib/all-versions'
import readFrontmatter from '@/frame/lib/read-frontmatter'
import { expandReusableNeedles, inLiquid, reusableNeedle } from './lib/in-liquid'
import {
  contentUrlPath,
  escapeDocsUrlPath,
  escapeMarkdownUrl,
} from '@/workflows/lib/content-url-path'
import { toCodeSpan } from '@/workflows/lib/format-file-list'

const { GITHUB_TOKEN, APP_URL, BASE_SHA, HEAD_SHA } = process.env
const context = github.context

// peter-evans/create-or-update-comment allows 65,536-character comments. This
// table measures itself before adding the key, so 32,768 leaves headroom.
const MAX_COMMENT_SIZE = 32768

const PROD_URL = 'https://docs.github.com'

if (import.meta.url.endsWith(process.argv[1])) {
  const baseOwner = context.payload.pull_request!.base.repo.owner.login
  const baseRepo = context.payload.pull_request!.base.repo.name

  const baseSHA = BASE_SHA || context.payload.pull_request!.base.sha
  const headSHA = HEAD_SHA || context.payload.pull_request!.head.sha

  const markdownTable = await main(baseOwner, baseRepo, baseSHA, headSHA)
  core.setOutput('changesTable', markdownTable)
}

async function main(owner: string, repo: string, baseSHA: string, headSHA: string) {
  if (!GITHUB_TOKEN) {
    throw new Error(`GITHUB_TOKEN environment variable not set`)
  }
  if (!APP_URL) {
    throw new Error(`APP_URL environment variable not set`)
  }

  const octokit = retryingGithub(GITHUB_TOKEN)

  // Compare through the base repo so forked head commits work.
  const response = await octokit.rest.repos.compareCommitsWithBasehead({
    owner,
    repo,
    basehead: `${baseSHA}...${headSHA}`,
  })

  const { files } = response.data
  const mergeBaseSHA = response.data.merge_base_commit.sha

  const pathPrefix = 'content/'
  const reusablesPrefix = 'data/reusables/'
  const articleFiles = (files || []).filter(
    ({ filename }) => filename.startsWith(pathPrefix) && filename.toLowerCase() !== 'readme.md',
  )
  const reusablesFiles = (files || []).filter(
    ({ filename }) =>
      filename.startsWith(reusablesPrefix) && filename.toLowerCase() !== 'readme.md',
  )

  const filesUsingReusables: File[] = []
  if (reusablesFiles.length) {
    const contentFilePaths = new Set<string>()
    const allContentFiles = getAllMarkdownFiles('content')
    const needles = expandReusableNeedles(
      new Set(reusablesFiles.map(({ filename }) => reusableNeedle(filename))),
      getAllMarkdownFiles('data/reusables'),
    )
    for (const needle of needles) {
      for (const [contentFilePath, contentFileContents] of allContentFiles) {
        if (inLiquid(contentFilePath, contentFileContents, needle)) {
          contentFilePaths.add(contentFilePath)
        }
      }
    }
    const articleFilesAlready = articleFiles.map((file) => file.filename)
    for (const contentFilePath of contentFilePaths) {
      if (articleFilesAlready.includes(contentFilePath)) continue
      filesUsingReusables.push({
        filename: contentFilePath,
        blob_url: makeBlobUrl(owner, repo, headSHA, contentFilePath),
        status: 'changed',
      })
    }
  }

  const lines = await Promise.all(
    articleFiles.map(async (file) => {
      const sourceUrl = file.blob_url
      const fileName = file.filename.slice(pathPrefix.length)
      const fileUrl = contentUrlPath(fileName)

      // The workflow runs from main, so request the file from the changed branch.
      const fileContents = await getContents(
        owner,
        repo,
        // The compare is three-dot, so removed files are guaranteed to exist at the merge base.
        file.status === 'removed' ? mergeBaseSHA : headSHA,
        file.filename,
      )

      const { data } = readFrontmatter(fileContents)
      if (!data) {
        console.warn(`Unable to extract frontmatter from ${file.filename}`)
        return
      }

      return makeRow({ file, fileName, sourceUrl, fileUrl, data })
    }),
  )

  lines.push(
    ...(await Promise.all(
      filesUsingReusables.map((file) => {
        const { data } = readFrontmatter(fs.readFileSync(file.filename, 'utf-8'))
        const fileName = file.filename.slice(pathPrefix.length)
        const fileUrl = contentUrlPath(fileName)
        return makeRow({
          file,
          fileName,
          sourceUrl: file.blob_url,
          fileUrl,
          data,
          fromReusable: true,
        })
      }),
    )),
  )

  const filteredLines = lines.filter(Boolean) as string[]
  if (!filteredLines.length) {
    console.warn(
      "No found files to generate a comment from. This PR doesn't contain any content changes.",
    )
    return ''
  }

  const headings = ['Source', 'Review', 'Production', 'What Changed']
  const markdownTableHead = [
    `| ${headings.map((heading) => `**${heading}**`).join(' | ')} |`,
    `| ${headings.map(() => ':---').join(' | ')} |`,
  ]
  let markdownTable = `${markdownTableHead.join('\n')}\n`
  for (const filteredLine of filteredLines) {
    if ((markdownTable + filteredLine).length > MAX_COMMENT_SIZE) {
      markdownTable += '\n**Note** There are more changes in this PR than we can show.'
      break
    }
    markdownTable += `${filteredLine}\n`
  }

  return markdownTable
}

function makeBlobUrl(owner: string, repo: string, sha: string, filePath: string) {
  return `https://github.com/${owner}/${repo}/blob/${sha}/${encodeURIComponent(filePath)}`
}

type File = {
  filename: string
  status: 'added' | 'removed' | 'modified' | 'renamed' | 'copied' | 'changed' | 'unchanged'
  blob_url: string
}

export function makeRow({
  file,
  fileUrl,
  fileName,
  sourceUrl,
  data,
  fromReusable,
}: {
  file: File
  fileUrl: string
  fileName: string
  sourceUrl: string
  data: { versions?: Record<string, string | string[]> } | undefined
  fromReusable?: boolean
}) {
  const docsUrlPath = escapeDocsUrlPath(fileUrl)
  let contentCell = ''
  let reviewCell = ''
  let prodCell = ''

  if (file.status === 'added') contentCell = 'New file: '
  else if (file.status === 'removed') contentCell = 'Removed: '
  // Escape pipes so GFM keeps one cell; parsers disagree on a pipe after a backslash, so encode those.
  const label = toCodeSpan(fileName.replace(/(?<=\\)\|/g, '%7C')).replace(/\|/g, '\\|')
  contentCell += `[${label}](${escapeMarkdownUrl(sourceUrl)})`

  try {
    // getApplicableVersions throws for missing, invalid, or unsupported versions frontmatter.
    const fileVersions: string[] = getApplicableVersions(data?.versions)

    for (const plan in allVersionShortnames) {
      // Plan shortnames, for example fpt, label links; full names match versions.
      const versions = fileVersions.filter((fileVersion) =>
        fileVersion.includes(allVersionShortnames[plan]),
      )

      if (versions.length === 1) {
        if (versions.toString() === nonEnterpriseDefaultVersion) {
          // Default free-pro-team URLs omit the version segment.

          reviewCell += `[${plan}](${APP_URL}/${docsUrlPath})<br>`
          prodCell += `[${plan}](${PROD_URL}/${docsUrlPath})<br>`
        } else {
          // Other single-version releases use the full version URL.

          reviewCell += `[${plan}](${APP_URL}/${versions}/${docsUrlPath})<br>`
          prodCell += `[${plan}](${PROD_URL}/${versions}/${docsUrlPath})<br>`
        }
      } else if (versions.length) {
        // GHES releases link each matching version.

        reviewCell += `${plan}@ `
        prodCell += `${plan}@ `

        for (const version of versions) {
          reviewCell += `[${version.split('@')[1]}](${APP_URL}/${version}/${docsUrlPath}) `
          prodCell += `[${version.split('@')[1]}](${PROD_URL}/${version}/${docsUrlPath}) `
        }
        reviewCell += '<br>'
        prodCell += '<br>'
      }
    }
  } catch {
    console.error(
      `Version information for ${file.filename} couldn't be determined from its frontmatter.`,
    )
  }
  let note = ''
  if (file.status === 'removed') {
    note = 'removed'
    // Removed files do not exist in the review environment, so review links do not apply.
    reviewCell = 'n/a'
  } else if (fromReusable) {
    note += 'from reusable'
  }

  return `| ${contentCell} | ${reviewCell} | ${prodCell} | ${note} |`
}

function getAllMarkdownFiles(directory: string): Map<string, string> {
  const options = {
    globs: ['**/*.md'],
    includeBasePath: true,
  }
  const contentFiles = new Map<string, string>()
  for (const file of walk(directory, options)) {
    contentFiles.set(file, fs.readFileSync(file, 'utf-8'))
  }
  return contentFiles
}

export default main
