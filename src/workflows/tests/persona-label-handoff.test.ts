import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

import { load } from 'js-yaml'
import { describe, expect, test, vi } from 'vitest'

type Workflow = {
  jobs: Record<string, { steps: { name: string; if?: string; with: { script: string } }[] }>
}

const workflowsDir = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../.github/workflows',
)
const personaWorkflow = load(
  fs.readFileSync(path.join(workflowsDir, 'add-persona-labelled-to-review-board.yml'), 'utf8'),
) as Workflow
const triageWorkflow = load(
  fs.readFileSync(path.join(workflowsDir, 'mark-labeled-as-triaged.yml'), 'utf8'),
) as Workflow
const script = personaWorkflow.jobs['handle-persona-label'].steps.find(
  (step: { name: string }) => step.name === 'Update triage label and comment',
)!.with.script

describe('persona label handoff', () => {
  async function run({
    comments = [],
    board = 'success',
    persona = 'true',
    open = 'true',
    item = 'issue',
  }: {
    comments?: { user: { login: string }; body: string }[]
    board?: string
    persona?: string
    open?: string
    item?: 'issue' | 'pull_request'
  } = {}) {
    const github = {
      rest: {
        issues: {
          addLabels: vi.fn(),
          removeLabel: vi.fn(),
          listComments: vi.fn(),
          createComment: vi.fn(),
        },
      },
      paginate: vi.fn().mockResolvedValue(comments),
    }
    const context = {
      repo: { owner: 'github', repo: 'docs' },
      issue: { number: 123 },
      payload: { [item]: { user: { login: 'contributor' } } },
    }
    await new Function(
      'github',
      'context',
      'core',
      'process',
      `return (async () => { ${script} })()`,
    )(github, context, { info: vi.fn() }, { env: { BOARD: board, PERSONA: persona, OPEN: open } })
    return github
  }

  test.each(['issue', 'pull_request'] as const)('acknowledges a routed %s once', async (item) => {
    const github = await run({ item })
    expect(github.rest.issues.removeLabel).toHaveBeenCalledOnce()
    expect(github.rest.issues.createComment).toHaveBeenCalledWith(
      expect.objectContaining({
        body: "Thanks for your submission, @contributor! We've marked this for review by the appropriate team.",
      }),
    )
  })

  test.each([
    "Thanks for your submission, @contributor! We've marked this for review by the appropriate team.",
    "Thank you for raising this! We've triaged this for review by the appropriate team.",
  ])('recognizes an existing acknowledgment: %s', async (body) => {
    const github = await run({ comments: [{ user: { login: 'github-actions[bot]' }, body }] })
    expect(github.rest.issues.removeLabel).toHaveBeenCalledOnce()
    expect(github.rest.issues.createComment).not.toHaveBeenCalled()
  })

  test('restores triage without commenting when routing fails', async () => {
    const github = await run({ board: 'failure' })
    expect(github.rest.issues.addLabels).toHaveBeenCalledWith(
      expect.objectContaining({ labels: ['triage'] }),
    )
    expect(github.rest.issues.removeLabel).not.toHaveBeenCalled()
    expect(github.rest.issues.createComment).not.toHaveBeenCalled()
  })

  test.each([
    [['builder persona'], 'Builder review'],
    [['driver persona'], 'Driver review'],
    [['driver persona', 'builder persona'], 'Builder and Driver'],
    [['triage'], ''],
  ])('sets Review needs from labels %j', async (labels, expected) => {
    const stateScript = personaWorkflow.jobs['handle-persona-label'].steps.find(
      (step: { name: string }) => step.name === 'Read live labels',
    )!.with.script
    const outputs: Record<string, unknown> = {}
    const github = {
      rest: {
        issues: {
          get: vi.fn().mockResolvedValue({
            data: { state: 'open', labels: labels.map((name) => ({ name })) },
          }),
        },
      },
    }
    await new Function('github', 'context', 'core', `return (async () => { ${stateScript} })()`)(
      github,
      { repo: { owner: 'github', repo: 'docs' }, issue: { number: 123 } },
      { info: vi.fn(), setOutput: (key: string, value: unknown) => (outputs[key] = value) },
    )
    expect(outputs['review-needs']).toBe(expected)
    expect(outputs.persona).toBe(expected !== '')
  })

  test('central triage leaves persona-label removal to the routing job', () => {
    const step = triageWorkflow.jobs['mark-as-triaged'].steps.find(
      (candidate: { name: string }) => candidate.name === 'Remove triage label',
    )
    expect(step?.if).toBe(
      "github.event.label.name != 'builder persona' && github.event.label.name != 'driver persona'",
    )
  })
})
