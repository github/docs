import * as coreLib from '@actions/core'
import { readFileSync } from 'fs'
import { load } from 'js-yaml'
import { difference, uniq } from 'lodash-es'

import { checkContentType, hasFrontmatterChange } from '@/workflows/fm-utils'
import github, { isRequestError } from '@/workflows/github'
import { formatFileList } from '@/workflows/lib/format-file-list'

const core = coreLib
const octokit = github()

const {
  PR_NUMBER,
  REPO_OWNER_AND_NAME,
  FILE_PATHS_NOT_ALLOWED,
  CHANGED_FILE_PATHS,
  ADDED_CONTENT_FILES,
  BASE_REF,
  HEAD_SHA,
} = process.env
const [owner, repo] = (REPO_OWNER_AND_NAME || '').split('/') || []
const filters = load(readFileSync('src/workflows/unallowed-contribution-filters.yml', 'utf8')) as {
  notAllowed: string[]
}

// Each file costs two API reads on the shared bot token.
const MAX_FRONTMATTER_CHECKS = 100

main()

async function main() {
  const unallowedChangedFiles = [...JSON.parse(FILE_PATHS_NOT_ALLOWED || '')]

  // Added content from forks is absent from github/docs, so content writers review it manually.
  const contentFilesToCheck: string[] = difference(
    JSON.parse(CHANGED_FILE_PATHS || ''),
    JSON.parse(ADDED_CONTENT_FILES || ''),
  )

  // Modified or deleted content can have contentType: rai, so check each file's frontmatter.
  unallowedChangedFiles.push(...checkContentType(contentFilesToCheck, 'rai'))

  // Skip the API reads when the PR already gets closed.
  if (unallowedChangedFiles.length === 0) {
    if (contentFilesToCheck.length > MAX_FRONTMATTER_CHECKS) {
      core.setFailed(
        `This PR changes more than ${MAX_FRONTMATTER_CHECKS} content files, so frontmatter changes need a manual review.`,
      )
      return
    }
    unallowedChangedFiles.push(...(await getFilesWithFrontmatterChanges(contentFilesToCheck)))
  }

  if (unallowedChangedFiles.length === 0) return

  // A newer push gets its own run, so don't close the PR for changes the author already removed.
  const { data: pullRequest } = await octokit.rest.pulls.get({
    owner,
    repo,
    pull_number: Number(PR_NUMBER || ''),
  })
  if (pullRequest.head.sha !== HEAD_SHA) {
    console.log(`Skipping because the PR head moved from ${HEAD_SHA} to ${pullRequest.head.sha}.`)
    return
  }

  const listUnallowedChangedFiles = formatFileList(uniq(unallowedChangedFiles))
  const listUnallowedFiles = filters.notAllowed
    .map((file: string) => `\n - ${file === '*' ? 'Anything in the root directory' : file}`)
    .join('')
  const reviewMessage = `👋 Hi there! It looks like you've modified some files that we can't accept as contributions:${listUnallowedChangedFiles}\n\nYou'll need to raise a new PR that doesn't include those changes, before we can review.\n\nThe complete list of files we can't accept are:${listUnallowedFiles}\n\nWe also can't accept changes to the frontmatter of content files (the section between the \`---\` lines at the top of each file), or contributions to files in the content directory with frontmatter \`contentType: rai\`. If you think frontmatter such as a title or intro needs to change, please open an issue instead. You can always check out our full [contribution guidelines](https://docs.github.com/en/contributing).`

  let workflowFailMessage =
    "It looks like you've modified some files that we can't accept as contributions."
  let createdComment

  // The invalid label triggers automatic PR closure.
  try {
    await octokit.rest.issues.addLabels({
      owner,
      repo,
      issue_number: Number(PR_NUMBER || ''),
      labels: ['invalid'],
    })
  } catch (err) {
    console.log('Error adding the `invalid` label.', err)
  }

  try {
    createdComment = await octokit.rest.issues.createComment({
      owner,
      repo,
      issue_number: Number(PR_NUMBER || ''),
      body: reviewMessage,
    })

    workflowFailMessage = `${workflowFailMessage} Please see ${createdComment.data.html_url} for details.`
  } catch (err) {
    console.log('Error creating comment.', err)
  }

  core.setFailed(workflowFailMessage)
}

// Compare against the merge base, so frontmatter edits merged to main after the fork branched don't count.
// Fetch head content through the API, so untrusted fork code is never checked out.
async function getFilesWithFrontmatterChanges(filePaths: string[]): Promise<string[]> {
  if (filePaths.length === 0) return []

  const { data: comparison } = await octokit.rest.repos.compareCommitsWithBasehead({
    owner,
    repo,
    basehead: `${BASE_REF}...${HEAD_SHA}`,
    per_page: 1,
  })
  const mergeBaseSha = comparison.merge_base_commit.sha

  const changedFiles = []
  for (const filePath of filePaths) {
    const baseContent = await getRawContent(filePath, mergeBaseSha)
    const headContent = await getRawContent(filePath, HEAD_SHA || '')
    // Deleted and renamed files have no content at one of the commits.
    if (baseContent === null || headContent === null) continue
    if (hasFrontmatterChange(baseContent, headContent)) {
      changedFiles.push(filePath)
    }
  }
  return changedFiles
}

async function getRawContent(path: string, ref: string): Promise<string | null> {
  try {
    const { data } = await octokit.rest.repos.getContent({
      owner,
      repo,
      path,
      ref,
      mediaType: { format: 'raw' },
    })
    return data as unknown as string
  } catch (err) {
    if (isRequestError(err, 404)) return null
    throw err
  }
}
