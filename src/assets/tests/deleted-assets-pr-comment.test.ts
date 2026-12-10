import { execFileSync } from 'child_process'

import { describe, expect, test, vi } from 'vitest'

const files = [
  { filename: 'assets/images/help/site-policy/github-privacy-statement(07.22.20)(fr).pdf' },
  { filename: "assets/images/help/octocat's image.png" },
  { filename: 'assets/images/help/$HOME and spaces.png' },
].map((file) => ({ ...file, status: 'removed' }))

vi.mock('@actions/github', () => ({
  context: { repo: { owner: 'github', repo: 'docs' }, payload: {} },
  getOctokit: () => ({
    rest: { repos: { compareCommitsWithBasehead: async () => ({ data: { files } }) } },
  }),
}))

describe('deleted assets PR comment', () => {
  test('quotes file names in the restore command so the shell keeps them intact', async () => {
    vi.stubEnv('GITHUB_TOKEN', 'test-token')
    const { default: main } = await import('@/assets/scripts/deleted-assets-pr-comment')

    const markdown = await main({ owner: 'github', repo: 'docs', baseSHA: 'a', headSHA: 'b' })

    const command = markdown.split('\n').find((line) => line.startsWith('git checkout'))
    expect(command).toBeDefined()
    const args = command!.replace('git checkout origin/main -- ', '')
    const output = execFileSync('bash', ['-c', `printf '%s\\n' ${args}`], { encoding: 'utf8' })
    expect(output.split('\n').filter(Boolean)).toEqual(files.map((file) => file.filename))
  })
})
