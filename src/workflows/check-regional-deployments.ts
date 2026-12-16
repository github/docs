import { appendFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Octokit } from '@octokit/rest'

import github from './github'
import { getActionContext } from './action-context'

const PRODUCTION_ENVIRONMENTS = ['production', 'gc-cus-02']

export type RegionalDeploymentCheck =
  | { ready: true }
  | { ready: false; environment: string; state: string }

export async function checkRegionalDeployments(
  octokit: Pick<Octokit, 'rest'>,
  owner: string,
  repo: string,
  sha: string,
  environments: readonly string[] = PRODUCTION_ENVIRONMENTS,
): Promise<RegionalDeploymentCheck> {
  for (const environment of environments) {
    const { data: deployments } = await octokit.rest.repos.listDeployments({
      owner,
      repo,
      sha,
      environment,
      per_page: 100,
    })
    const [latestDeployment] = [...deployments].sort((a, b) =>
      b.created_at.localeCompare(a.created_at),
    )

    if (!latestDeployment) {
      return { ready: false, environment, state: 'not found' }
    }

    const { data: statuses } = await octokit.rest.repos.listDeploymentStatuses({
      owner,
      repo,
      deployment_id: latestDeployment.id,
      per_page: 1,
    })
    const state = statuses[0]?.state ?? 'unknown'

    if (state !== 'success') {
      return { ready: false, environment, state }
    }
  }

  return { ready: true }
}

export function writeCheckOutput(
  result: RegionalDeploymentCheck,
  outputPath = process.env.GITHUB_OUTPUT,
): void {
  if (!outputPath) {
    throw new Error('GITHUB_OUTPUT is not set')
  }

  appendFileSync(outputPath, `ready=${result.ready}\n`)
}

async function main() {
  const sha = process.env.HEAD_SHA
  if (!sha) {
    throw new Error('HEAD_SHA is not set')
  }

  const { owner, repo } = getActionContext()
  const result = await checkRegionalDeployments(github(), owner, repo, sha)

  if (!result.ready) {
    console.log(
      `Latest ${result.environment} deployment for ${sha} is ${result.state}; skipping purge.`,
    )
  }

  writeCheckOutput(result)
}

const isEntryPoint =
  !!process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)

if (isEntryPoint) {
  await main()
}
