import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import type { Octokit } from '@octokit/rest'
import { afterEach, describe, expect, test, vi } from 'vitest'

import { checkRegionalDeployments, writeCheckOutput } from '../check-regional-deployments'

type Deployment = {
  id: number
  sha: string
  environment: string
  created_at: string
}

type DeploymentStatus = {
  state: string
}

function makeOctokit(
  deploymentsByEnvironment: Record<string, Deployment[]>,
  statusesByDeployment: Record<number, DeploymentStatus[]>,
) {
  const listDeployments = vi.fn(async ({ environment }: { environment: string }) => ({
    data: deploymentsByEnvironment[environment] ?? [],
  }))
  const listDeploymentStatuses = vi.fn(async ({ deployment_id }: { deployment_id: number }) => ({
    data: statusesByDeployment[deployment_id] ?? [],
  }))
  const octokit = {
    rest: {
      repos: {
        listDeployments,
        listDeploymentStatuses,
      },
    },
  } as unknown as Pick<Octokit, 'rest'>

  return { octokit, listDeployments, listDeploymentStatuses }
}

const deployment = (id: number, environment: string, createdAt: string): Deployment => ({
  id,
  sha: 'head-sha',
  environment,
  created_at: createdAt,
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('checkRegionalDeployments', () => {
  test('returns ready when both regional deployments succeeded', async () => {
    const { octokit, listDeployments } = makeOctokit(
      {
        production: [deployment(1, 'production', '2026-12-10T10:00:00Z')],
        'gc-cus-02': [deployment(2, 'gc-cus-02', '2026-12-10T10:01:00Z')],
      },
      {
        1: [{ state: 'success' }],
        2: [{ state: 'success' }],
      },
    )

    await expect(
      checkRegionalDeployments(octokit, 'github', 'docs-internal', 'head-sha'),
    ).resolves.toEqual({ ready: true })

    expect(listDeployments).toHaveBeenNthCalledWith(1, {
      owner: 'github',
      repo: 'docs-internal',
      sha: 'head-sha',
      environment: 'production',
      per_page: 100,
    })
    expect(listDeployments).toHaveBeenNthCalledWith(2, {
      owner: 'github',
      repo: 'docs-internal',
      sha: 'head-sha',
      environment: 'gc-cus-02',
      per_page: 100,
    })
  })

  test('returns not ready when a region has no deployment for the SHA', async () => {
    const { octokit, listDeploymentStatuses } = makeOctokit(
      { production: [], 'gc-cus-02': [deployment(2, 'gc-cus-02', '2026-12-10T10:01:00Z')] },
      { 2: [{ state: 'success' }] },
    )

    await expect(
      checkRegionalDeployments(octokit, 'github', 'docs-internal', 'head-sha'),
    ).resolves.toEqual({ ready: false, environment: 'production', state: 'not found' })
    expect(listDeploymentStatuses).not.toHaveBeenCalled()
  })

  test.each(['in_progress', 'failure'])(
    'returns not ready when the latest %s status is not success',
    async (state) => {
      const { octokit, listDeploymentStatuses } = makeOctokit(
        {
          production: [deployment(1, 'production', '2026-12-10T10:00:00Z')],
          'gc-cus-02': [deployment(2, 'gc-cus-02', '2026-12-10T10:01:00Z')],
        },
        {
          1: [{ state: 'success' }],
          2: [{ state }, { state: 'success' }],
        },
      )

      await expect(
        checkRegionalDeployments(octokit, 'github', 'docs-internal', 'head-sha'),
      ).resolves.toEqual({ ready: false, environment: 'gc-cus-02', state })
      expect(listDeploymentStatuses).toHaveBeenLastCalledWith({
        owner: 'github',
        repo: 'docs-internal',
        deployment_id: 2,
        per_page: 1,
      })
    },
  )

  test('checks the newest deployment when an environment has multiple deployments for the SHA', async () => {
    const { octokit, listDeploymentStatuses } = makeOctokit(
      {
        production: [
          deployment(1, 'production', '2026-12-10T10:00:00Z'),
          deployment(2, 'production', '2026-12-10T10:02:00Z'),
        ],
        'gc-cus-02': [deployment(3, 'gc-cus-02', '2026-12-10T10:01:00Z')],
      },
      {
        1: [{ state: 'failure' }],
        2: [{ state: 'success' }],
        3: [{ state: 'success' }],
      },
    )

    await expect(
      checkRegionalDeployments(octokit, 'github', 'docs-internal', 'head-sha'),
    ).resolves.toEqual({ ready: true })
    expect(listDeploymentStatuses).toHaveBeenNthCalledWith(1, {
      owner: 'github',
      repo: 'docs-internal',
      deployment_id: 2,
      per_page: 1,
    })
  })

  test('propagates GitHub API errors', async () => {
    const { octokit, listDeployments } = makeOctokit({}, {})
    listDeployments.mockRejectedValue(new Error('API unavailable'))

    await expect(
      checkRegionalDeployments(octokit, 'github', 'docs-internal', 'head-sha'),
    ).rejects.toThrow('API unavailable')
  })
})

describe('writeCheckOutput', () => {
  test('appends the readiness result to the GitHub Actions output file', () => {
    const directory = mkdtempSync(path.join(tmpdir(), 'regional-deployments-'))
    const outputPath = path.join(directory, 'output')

    try {
      writeCheckOutput({ ready: true }, outputPath)
      writeCheckOutput({ ready: false, environment: 'gc-cus-02', state: 'in_progress' }, outputPath)

      expect(readFileSync(outputPath, 'utf8')).toBe('ready=true\nready=false\n')
    } finally {
      rmSync(directory, { recursive: true, force: true })
    }
  })

  test('requires a GitHub Actions output path', () => {
    expect(() => writeCheckOutput({ ready: true }, '')).toThrow('GITHUB_OUTPUT is not set')
  })
})
