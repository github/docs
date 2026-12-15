import * as core from '@actions/core'
import { graphql } from '@octokit/graphql'

import {
  addItemToProject,
  isDocsTeamMember,
  isGitHubOrgMember,
  findFieldID,
  findSingleSelectID,
  generateUpdateProjectV2ItemFieldMutation,
  getFeature,
  getSize,
  type ProjectV2Data,
  type ItemData,
} from './projects'

// Copilot PRs use their first non-Copilot assignee as the human contributor.
function getCopilotAuthorInfo(data: ItemData): {
  isCopilotAuthor: boolean
  copilotAssignee: string
} {
  const item = data.item

  const isCopilotAuthor = !!(
    item.__typename === 'PullRequest' &&
    item.author &&
    item.author.login === 'copilot-swe-agent'
  )

  // copilot-swe-agent is usually an assignee too, so skip it.
  let copilotAssignee = ''
  if (isCopilotAuthor && item.assignees && item.assignees.nodes) {
    const assigneeLogins = item.assignees.nodes
      .map((assignee) => assignee.login)
      .filter((login) => login !== 'copilot-swe-agent')

    copilotAssignee = assigneeLogins.length > 0 ? assigneeLogins[0] : ''
  }

  return { isCopilotAuthor, copilotAssignee: copilotAssignee || '' }
}

// The value for the board's "Contributor" field, which depends on whether
// Copilot authored the PR and whether the author is a first-time contributor.
function getAuthorFieldValue(
  isCopilotAuthor: boolean,
  copilotAssignee: string,
  firstTimeContributor: boolean | undefined,
): string {
  if (isCopilotAuthor) {
    return copilotAssignee ? `Copilot + ${copilotAssignee}` : 'Copilot'
  }

  const authorLogin = process.env.AUTHOR_LOGIN || ''

  if (firstTimeContributor) {
    return authorLogin
      ? `${authorLogin} (:star: first time contributor)`
      : ':star: first time contributor'
  }

  return authorLogin
}

async function run() {
  const data = (await graphql(
    `
      query ($organization: String!, $projectNumber: Int!, $id: ID!) {
        organization(login: $organization) {
          projectV2(number: $projectNumber) {
            id
            fields(first: 100) {
              nodes {
                ... on ProjectV2Field {
                  id
                  name
                }
                ... on ProjectV2SingleSelectField {
                  id
                  name
                  options {
                    id
                    name
                  }
                }
              }
            }
          }
        }
        item: node(id: $id) {
          __typename
          ... on PullRequest {
            files(first: 100) {
              nodes {
                additions
                deletions
                path
              }
            }
            author {
              login
            }
            assignees(first: 10) {
              nodes {
                login
              }
            }
          }
        }
      }
    `,
    {
      id: process.env.ITEM_NODE_ID,
      organization: process.env.ORGANIZATION,
      projectNumber: parseInt(process.env.PROJECT_NUMBER || ''),
      headers: {
        authorization: `token ${process.env.TOKEN}`,
      },
    },
  )) as ProjectV2Data & ItemData

  const projectID = data.organization.projectV2.id
  core.info(
    `Processing ${data.item.__typename} ${process.env.ITEM_NODE_ID} from ${process.env.REPO} ` +
      `by ${process.env.AUTHOR_LOGIN || '(unknown author)'} for project ${process.env.PROJECT_NUMBER}`,
  )

  const datePostedID = findFieldID('Date posted', data)
  const reviewDueDateID = findFieldID('Review due date', data)
  const statusID = findFieldID('Status', data)
  const featureID = findFieldID('Feature', data)
  const contributorTypeID = findFieldID('Contributor type', data)
  const sizeTypeID = findFieldID('Size', data)
  const authorID = findFieldID('Contributor', data)

  const readyForReviewID = findSingleSelectID('Ready for review', 'Status', data)
  const hubberTypeID = findSingleSelectID('Hubber or partner', 'Contributor type', data)
  const docsMemberTypeID = findSingleSelectID('Docs team', 'Contributor type', data)
  const osContributorTypeID = findSingleSelectID('OS contributor', 'Contributor type', data)

  const newItemID = await addItemToProject(process.env.ITEM_NODE_ID || '', projectID)
  core.info(`Added to project as item ${newItemID}`)

  const feature = getFeature(data)
  const size = getSize(data)
  const sizeType = findSingleSelectID(size, 'Size', data)

  // Bot logins such as dependabot[bot] cannot be resolved as regular GitHub users.
  const isBotAuthor = (process.env.AUTHOR_LOGIN || '').endsWith('[bot]')

  // The REST login for Copilot-authored PRs is "Copilot", which is not a User either.
  const { isCopilotAuthor, copilotAssignee } = getCopilotAuthorInfo(data)
  const copilotAssigneeLog = isCopilotAuthor
    ? `, copilot assignee=${copilotAssignee || '(none)'}`
    : ''
  core.info(`Author checks: bot=${isBotAuthor}, copilot=${isCopilotAuthor}${copilotAssigneeLog}`)

  // github/docs PRs from new human contributors are flagged as first time contributors next to the login.
  let firstTimeContributor
  if (!isBotAuthor && !isCopilotAuthor && process.env.REPO === 'github/docs') {
    const contributorData: Record<string, unknown> = await graphql(
      `
        query ($author: String!) {
          user(login: $author) {
            contributionsCollection {
              pullRequestContributionsByRepository {
                contributions {
                  totalCount
                }
                repository {
                  nameWithOwner
                }
              }
              issueContributionsByRepository {
                contributions {
                  totalCount
                }
                repository {
                  nameWithOwner
                }
              }
            }
          }
        }
      `,
      {
        author: process.env.AUTHOR_LOGIN,
        headers: {
          authorization: `token ${process.env.TOKEN}`,
        },
      },
    )
    const user = contributorData.user as Record<string, unknown>
    const contributionsCollection = user.contributionsCollection as Record<string, unknown>
    const pullRequestContributions =
      contributionsCollection.pullRequestContributionsByRepository as Array<Record<string, unknown>>
    const docsPRData = pullRequestContributions.filter((item: Record<string, unknown>) => {
      const repository = item.repository as Record<string, unknown>
      return repository.nameWithOwner === 'github/docs'
    })[0]
    const prContributions = docsPRData
      ? (docsPRData.contributions as Record<string, unknown>)
      : undefined
    const prCount = prContributions ? (prContributions.totalCount as number) : 0

    const issueContributions = contributionsCollection.issueContributionsByRepository as Array<
      Record<string, unknown>
    >
    const docsIssueData = issueContributions.filter((item: Record<string, unknown>) => {
      const repository = item.repository as Record<string, unknown>
      return repository.nameWithOwner === 'github/docs'
    })[0]
    const issueContributionsObj = docsIssueData
      ? (docsIssueData.contributions as Record<string, unknown>)
      : undefined
    const issueCount = issueContributionsObj ? (issueContributionsObj.totalCount as number) : 0

    if (prCount + issueCount <= 1) {
      firstTimeContributor = true
    }
    core.info(
      `${process.env.AUTHOR_LOGIN} has ${prCount} PR and ${issueCount} issue contributions ` +
        `to github/docs, so first time contributor=${!!firstTimeContributor}`,
    )
  } else {
    core.info('Skipping first time contributor check (not a human author in github/docs)')
  }
  const turnaround = process.env.REPO === 'github/docs' ? 3 : 2

  const authorFieldValue = getAuthorFieldValue(
    isCopilotAuthor,
    copilotAssignee,
    firstTimeContributor,
  )
  core.info(`Contributor field value: "${authorFieldValue}"`)

  const updateProjectV2ItemMutation = generateUpdateProjectV2ItemFieldMutation({
    item: newItemID,
    author: authorFieldValue,
    turnaround,
    feature,
  })

  let contributorType
  let contributorTypeReason
  if (isCopilotAuthor || isBotAuthor) {
    // Treat Copilot and bot-authored PRs as Docs team.
    contributorType = docsMemberTypeID
    contributorTypeReason = 'Docs team (Copilot or bot author)'
  } else if (await isDocsTeamMember(process.env.AUTHOR_LOGIN || '')) {
    contributorType = docsMemberTypeID
    contributorTypeReason = 'Docs team (docs team member)'
  } else if (await isGitHubOrgMember(process.env.AUTHOR_LOGIN || '')) {
    contributorType = hubberTypeID
    contributorTypeReason = 'Hubber or partner (github org member)'
  } else if (process.env.REPO === 'github/docs') {
    contributorType = osContributorTypeID
    contributorTypeReason = 'OS contributor (non-member in github/docs)'
  } else {
    // Fall back to hubber so the PR stays visible on the board.
    contributorType = hubberTypeID
    contributorTypeReason = 'Hubber or partner (fallback)'
  }
  core.info(`Contributor type: ${contributorTypeReason}`)

  core.info(
    `Populating fields for item ${newItemID}: Status="Ready for review", Size="${size}", ` +
      `Feature="${feature}", review turnaround=${turnaround} weekdays`,
  )

  await graphql(updateProjectV2ItemMutation, {
    project: projectID,
    statusID,
    statusValueID: readyForReviewID,
    datePostedID,
    reviewDueDateID,
    contributorTypeID,
    contributorType,
    sizeTypeID,
    sizeType,
    featureID,
    authorID,
    headers: {
      authorization: `token ${process.env.TOKEN}`,
    },
  })
  core.info('Done populating fields for item')

  return newItemID
}

export { run }

try {
  await run()
} catch (error) {
  console.log(`#ERROR# ${error}`)
  process.exit(1)
}
