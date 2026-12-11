import { fileURLToPath } from 'url'
import path from 'path'
import fs from 'fs'
import os from 'os'

import { describe, expect, test, vi } from 'vitest'
import { load } from 'js-yaml'
import { flatten } from 'flat'
import { chain, get } from 'lodash-es'
import walkSync from 'walk-sync'

const githubOwnedActionsRegex =
  /^(actions\/(cache|checkout|download-artifact|upload-artifact)@v\d+(\.\d+)*)$/
const actionHashRegexp = /^[A-Za-z0-9-/]+@[0-9a-f]{40}$/
const internalReusableWorkflowRegexp =
  /^github\/internal-actions\/\.github\/workflows\/[A-Za-z0-9_-]+\.ya?ml@main$/
const checkoutRegexp = /^[actions/checkout]+@(v\d+(\.\d+)*|[0-9a-f]{40})$/
const permissionsRegexp = /(read|write)/

interface WorkflowTriggers {
  schedule?: Array<{ cron: string }>
  [key: string]: unknown
}

type WorkflowMeta = {
  filename: string
  fullpath: string
  data: {
    name: string
    on: WorkflowTriggers
    permissions: Record<string, string>
    env?: Record<string, unknown>
    jobs: Record<string, WorkflowJob>
  }
}

interface WorkflowJob {
  if?: string
  permissions?: Record<string, string> | string
  env?: Record<string, unknown>
  steps: WorkflowStep[]
}

interface WorkflowStep {
  uses?: string
  run?: string
  with?: Record<string, unknown>
  [key: string]: unknown
}

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const workflowsDir = path.join(__dirname, '../../../.github/workflows')
const workflows: WorkflowMeta[] = fs
  .readdirSync(workflowsDir)
  .filter((filename) => filename.endsWith('.yml') || filename.endsWith('.yaml'))
  .filter((filename) => filename !== 'moda-ci.yaml')
  // Agentic workflow lock files are auto-generated.
  .filter((filename) => !filename.endsWith('.lock.yml'))
  .map((filename) => {
    const fullpath = path.join(workflowsDir, filename)
    const data = load(fs.readFileSync(fullpath, 'utf8')) as WorkflowMeta['data']
    return { filename, fullpath, data }
  })

describe('invalid PR run cancellation', () => {
  const repo = { owner: 'github', repo: 'docs' }
  const source = { full_name: 'contributor/docs' }
  const pr = { number: 123, head: { sha: 'abc123', ref: 'patch-1', repo: source } }
  const context = { repo, payload: { pull_request: pr } }
  const core = { info: vi.fn() }
  const run = {
    id: 1,
    name: 'Test',
    event: 'pull_request',
    path: '.github/workflows/test.yml',
    status: 'in_progress',
    head_branch: pr.head.ref,
    head_repository: source,
    pull_requests: [] as { number: number }[],
  }
  const workflow = workflows.find(({ filename }) => filename === 'close-on-invalid-label.yaml')!
  const script = workflow.data.jobs['close-on-adding-invalid-label'].steps.find(
    ({ name }) => name === 'Cancel CI for the invalid PR',
  )!.with!.script

  function cancellationClient(runs = [run], labels = ['invalid']) {
    return {
      rest: {
        pulls: {
          get: vi
            .fn()
            .mockResolvedValue({ data: { ...pr, labels: labels.map((name) => ({ name })) } }),
        },
        actions: { listWorkflowRunsForRepo: vi.fn(), cancelWorkflowRun: vi.fn() },
      },
      paginate: vi.fn().mockResolvedValue(runs),
    }
  }

  async function execute(github: object) {
    core.info.mockClear()
    await new Function('github', 'context', 'core', `return (async () => { ${script} })()`)(
      github,
      context,
      core,
    )
  }

  test('cancels fork CI without PR metadata, but not unrelated runs or protected workflows', async () => {
    const github = cancellationClient([
      run,
      {
        ...run,
        id: 2,
        event: 'pull_request_target',
        path: '.github/workflows/triage-pull-requests.yml',
        status: 'queued',
      },
      ...[
        'test-changed-content.yml',
        'content-linter-rules-docs.yml',
        'article-api-docs.yml',
        'move-content.yml',
      ].map((file, index) => ({ ...run, id: index + 3, path: `.github/workflows/${file}` })),
      { ...run, head_branch: 'another-branch' },
      { ...run, head_repository: { full_name: 'another/docs' } },
      { ...run, pull_requests: [{ number: 456 }] },
      { ...run, event: 'push' },
      { ...run, status: 'completed' },
      ...[
        'repo-sync.yml',
        'check-for-spammy-prs.yml',
        'close-on-invalid-label.yaml',
        'triage-unallowed-contributions.yml',
        'review-comment.yml',
        'notify-when-maintainers-cannot-edit.yaml',
      ].map((file) => ({ ...run, path: `.github/workflows/${file}` })),
    ])
    await execute(github)
    expect(github.paginate).toHaveBeenCalledWith(github.rest.actions.listWorkflowRunsForRepo, {
      ...repo,
      head_sha: pr.head.sha,
      per_page: 100,
    })
    expect(github.rest.actions.cancelWorkflowRun.mock.calls).toEqual([
      [{ ...repo, run_id: 1 }],
      [{ ...repo, run_id: 2 }],
      ...[3, 4, 5, 6].map((run_id) => [{ ...repo, run_id }]),
    ])
    expect(core.info).toHaveBeenCalledWith(
      'Skipping run 1 (.github/workflows/review-comment.yml): workflow is not a cancellation target.',
    )
    expect(core.info).toHaveBeenCalledWith(
      'Cancellation summary: 6 requested, 0 no longer cancellable, 11 skipped.',
    )
  })

  test.each([{ labels: [] }, { labels: ['invalid', 'skip-spammy-check'] }])(
    'leaves recovered PRs alone ($labels)',
    async ({ labels }) => {
      const github = cancellationClient([run], labels)
      await execute(github)
      expect(github.paginate).not.toHaveBeenCalled()
      expect(core.info).toHaveBeenCalledWith(expect.stringContaining('Skipping cancellation:'))
    },
  )

  test('continues past a cancellation race but surfaces permission failures', async () => {
    const github = cancellationClient([run, { ...run, id: 2 }])
    github.rest.actions.cancelWorkflowRun.mockRejectedValueOnce({ status: 409 })
    await execute(github)
    expect(github.rest.actions.cancelWorkflowRun).toHaveBeenCalledTimes(2)
    expect(core.info).toHaveBeenCalledWith(
      'Cancellation summary: 1 requested, 1 no longer cancellable, 0 skipped.',
    )
    const error = { status: 403 }
    github.rest.actions.cancelWorkflowRun.mockRejectedValueOnce(error)
    await expect(execute(github)).rejects.toBe(error)
  })
})

describe('merge queue restriction', () => {
  const TECHNICAL_CONTENT = 325922
  const RELEASE_NOTES = 1234567
  const SITE_POLICY = 7654321
  const TEAM_ROUTE = 'GET /organizations/{org_id}/team/{team_id}'
  const MEMBERSHIP_ROUTE = `${TEAM_ROUTE}/memberships/{username}`
  const COMPARE_ROUTE = 'GET /repos/{owner}/{repo}/compare/{basehead}'
  const workflow = workflows.find(({ filename }) => filename === 'restrict-merge-queue.yml')!
  const script = workflow.data.jobs['merge-queue-restriction'].steps[0].with!.script as string
  const releaseNotesId = /id: \w+(,\s+name: '[^']+',\s+label: 'GHES release notes')/
  const withTeam = script.replace(releaseNotesId, `id: ${RELEASE_NOTES}$1`)
  const withoutTeam = script.replace(releaseNotesId, 'id: null$1')
  const withSitePolicy = withTeam.replace(
    'const TEAMS = [',
    `const TEAMS = [{
      id: ${SITE_POLICY},
      name: 'github/site-policy-admins',
      label: 'site policy',
      paths: [/^content\\/site-policy\\//],
      reviewRepo: 'github/site-policy',
    },`,
  )
  const context = {
    actor: 'monalisa',
    repo: { owner: 'github', repo: 'docs-internal' },
    payload: {
      merge_group: {
        head_ref: 'refs/heads/gh-readonly-queue/main/pr-65013-0f3c9a1',
        base_sha: 'a1b2c3',
        head_sha: 'd4e5f6',
      },
    },
  }
  const notFound = Object.assign(new Error('Not Found'), { status: 404 })
  const releaseNote = { filename: 'data/release-notes/enterprise-server/3-22/8.yml' }

  type ChangedFile = { filename: string; previous_filename?: string; status?: string }
  function client({
    members = [] as number[],
    hiddenTeams = [] as number[],
    files = [releaseNote] as ChangedFile[],
    compare = {},
    comments = [] as { body: string }[],
  } = {}) {
    const request = vi.fn(async (route: string, params: Record<string, unknown>) => {
      const teamId = params.team_id as number
      if (route === MEMBERSHIP_ROUTE && members.includes(teamId))
        return { data: { state: 'active' } }
      if (route === MEMBERSHIP_ROUTE || hiddenTeams.includes(teamId)) throw notFound
      if (route === TEAM_ROUTE) return { data: { slug: `team-${teamId}` } }
      if (route === COMPARE_ROUTE) {
        return { data: { status: 'ahead', behind_by: 0, files, ...compare } }
      }
      throw new Error(`Unexpected route ${route}`)
    })
    return {
      request,
      paginate: vi.fn().mockResolvedValue(comments),
      rest: { issues: { listComments: vi.fn(), createComment: vi.fn() } },
    }
  }

  async function execute(github: ReturnType<typeof client>, source = withTeam) {
    const core = { info: vi.fn(), warning: vi.fn(), setFailed: vi.fn() }
    await new Function('github', 'context', 'core', `return (async () => { ${source} })()`)(
      github,
      context,
      core,
    )
    const comment = github.rest.issues.createComment.mock.calls[0]?.[0]?.body as string | undefined
    return { core, comment }
  }

  function routes(github: ReturnType<typeof client>) {
    return github.request.mock.calls.map(([route]) => route)
  }

  test('lets Technical Content merge without checking files', async () => {
    const github = client({ members: [TECHNICAL_CONTENT] })
    const { core, comment } = await execute(github)
    expect(core.setFailed).not.toHaveBeenCalled()
    expect(routes(github)).toEqual([MEMBERSHIP_ROUTE])
    expect(comment).toBeUndefined()
  })

  test('blocks everyone else while the release notes team is unset', async () => {
    const github = client({ members: [RELEASE_NOTES] })
    const { core, comment } = await execute(github, withoutTeam)
    expect(core.setFailed).toHaveBeenCalledWith(expect.stringContaining('is not an active member'))
    expect(routes(github)).not.toContain(COMPARE_ROUTE)
    expect(comment).toContain('Only the GitHub Technical Content team merges')
  })

  test('lets the release notes team merge release notes and reusables', async () => {
    const github = client({
      members: [RELEASE_NOTES],
      files: [
        releaseNote,
        { filename: 'data/release-notes/enterprise-server/3-23/0-rc1.yml' },
        {
          filename: 'data/release-notes/enterprise-server/3-21/12.yml',
          previous_filename: 'data/release-notes/enterprise-server/3-21/11.yml',
        },
        { filename: 'data/reusables/release-notes/2026-10-merge-bypass-required-status-checks.md' },
      ],
    })
    const { core, comment } = await execute(github)
    expect(core.setFailed).not.toHaveBeenCalled()
    expect(github.request).toHaveBeenCalledWith(COMPARE_ROUTE, {
      ...context.repo,
      basehead: 'a1b2c3...d4e5f6',
    })
    expect(comment).toContain(`<!-- merge-queue-restriction-path-team-${RELEASE_NOTES} -->`)
    expect(comment).toContain('under the GHES release notes exception')
    expect(comment).toContain('https://github.com/github/docs-content/issues/new?title=')
    expect(comment).toContain('github%2Fdocs-internal%2365013')
  })

  test('comments about the exception only once and never blocks on comment failures', async () => {
    const commented = client({
      members: [RELEASE_NOTES],
      comments: [{ body: `<!-- merge-queue-restriction-path-team-${RELEASE_NOTES} -->\nEarlier` }],
    })
    expect((await execute(commented)).comment).toBeUndefined()

    const failing = client({ members: [RELEASE_NOTES] })
    failing.rest.issues.createComment.mockRejectedValue(new Error('Server Error'))
    const { core } = await execute(failing)
    expect(core.setFailed).not.toHaveBeenCalled()
    expect(core.warning).toHaveBeenCalledWith(expect.stringContaining('Server Error'))
  })

  test.each([
    { filename: 'content/admin/release-notes.md' },
    {
      filename: 'content/admin/upgrade-notes.md',
      previous_filename: 'content/admin/release-notes.md',
    },
    { filename: releaseNote.filename, previous_filename: 'content/admin/release-notes.md' },
    { filename: releaseNote.filename, status: 'renamed' },
    { filename: 'data/release-notes/enterprise-server/3-22/PLACEHOLDER.yml' },
    { filename: 'data/release-notes/enterprise-server/3-22/0-rc.yml' },
    { filename: 'data/reusables/release-notes/.2024-08-resolvconf-wont-start.md.swp' },
    { filename: 'data/reusables/enterprise/release-notes.md' },
  ])('blocks the release notes team from merging %o', async (file) => {
    const github = client({ members: [RELEASE_NOTES], files: [releaseNote, file] })
    const { core, comment } = await execute(github)
    expect(core.setFailed).toHaveBeenCalledWith(expect.stringContaining('1 file(s) outside'))
    expect(comment).toContain('but this one changes other files')
  })

  test('keeps separate explanations for each rejection reason', async () => {
    const outside = { filename: 'content/admin/release-notes.md' }
    const afterGeneric = client({
      members: [RELEASE_NOTES],
      files: [releaseNote, outside],
      comments: [{ body: '<!-- merge-queue-restriction -->\nEarlier' }],
    })
    expect((await execute(afterGeneric)).comment).toContain(
      '<!-- merge-queue-restriction-outside-paths -->',
    )

    const afterOutside = client({
      comments: [{ body: '<!-- merge-queue-restriction-outside-paths -->\nEarlier' }],
    })
    expect((await execute(afterOutside)).comment).toContain('<!-- merge-queue-restriction -->\n')
  })

  test('blocks people outside both teams without listing files', async () => {
    const github = client()
    const { core, comment } = await execute(github)
    expect(core.setFailed).toHaveBeenCalledWith(expect.stringContaining('is not an active member'))
    expect(routes(github)).not.toContain(COMPARE_ROUTE)
    expect(comment).toContain('Only the GitHub Technical Content team merges')
  })

  test.each([
    { status: 'diverged' },
    { behind_by: 1 },
    { files: [] },
    { files: Array.from({ length: 300 }, () => releaseNote) },
  ])('fails closed on an incomplete comparison %o', async (compare) => {
    const { core, comment } = await execute(client({ members: [RELEASE_NOTES], compare }))
    expect(core.setFailed).toHaveBeenCalledWith(expect.stringContaining('Failing closed'))
    expect(comment).toBeUndefined()
  })

  test('fails closed when docs-bot cannot see the release notes team', async () => {
    const github = client({ hiddenTeams: [RELEASE_NOTES] })
    const { core, comment } = await execute(github)
    expect(core.setFailed).toHaveBeenCalledWith(expect.stringContaining('Could not read'))
    expect(comment).toBeUndefined()
  })

  test('requires one team to cover every changed file', async () => {
    expect(withSitePolicy).toContain(`id: ${SITE_POLICY}`)
    const sitePolicy = { filename: 'content/site-policy/privacy-policies/github-cookies.md' }

    const allowed = await execute(
      client({ members: [SITE_POLICY], files: [sitePolicy] }),
      withSitePolicy,
    )
    expect(allowed.core.setFailed).not.toHaveBeenCalled()
    expect(allowed.comment).toContain('under the site policy exception')
    expect(allowed.comment).toContain('https://github.com/github/site-policy/issues/new?')

    const requeued = await execute(
      client({
        members: [SITE_POLICY],
        files: [sitePolicy],
        comments: [{ body: `<!-- merge-queue-restriction-path-team-${RELEASE_NOTES} -->` }],
      }),
      withSitePolicy,
    )
    expect(requeued.comment).toContain('under the site policy exception')

    const otherTeam = await execute(client({ members: [SITE_POLICY] }), withSitePolicy)
    expect(otherTeam.core.setFailed).toHaveBeenCalledWith(expect.stringContaining('1 file(s)'))

    const secondNote = { filename: 'data/release-notes/enterprise-server/3-21/13.yml' }
    const mixed = await execute(
      client({
        members: [SITE_POLICY, RELEASE_NOTES],
        files: [releaseNote, secondNote, sitePolicy],
      }),
      withSitePolicy,
    )
    expect(mixed.core.setFailed).toHaveBeenCalledWith(
      expect.stringMatching(/is on github\/site-policy-admins and github\/.+ 1 file\(s\)/),
    )
    expect(mixed.comment).toContain('change only site policy, and members of')
  })
})

function actionsUsedInWorkflow(workflow: WorkflowMeta) {
  return Object.keys(flatten(workflow))
    .filter((key) => key.endsWith('.uses'))
    .map((key) => get(workflow, key))
}

const allUsedActions = chain(workflows)
  .map(actionsUsedInWorkflow)
  .flatten()
  .uniq()
  .filter((use) => !use.startsWith('.'))
  .sort()
  .value()

const cfsWorkflowInputs = {
  registry: '${{ vars.CFS_NPM_REGISTRY }}',
  'tenant-id': '${{ vars.CFS_GITHUBAZURE_TENANT_ID }}',
  'reader-client-id': '${{ vars.CFS_GITHUBAZURE_READER_CLIENT_ID }}',
}

const exactDocsInternalRepoEqualityRegex =
  /^(?:github\.repository\s*==\s*['"]github\/docs-internal['"]|['"]github\/docs-internal['"]\s*==\s*github\.repository)$/

function unwrapOuterParens(expression: string): string {
  let expr = expression.trim()
  while (expr.startsWith('(') && expr.endsWith(')')) {
    let depth = 0
    let quote: string | null = null
    let wrapsEntireExpr = true
    for (let i = 0; i < expr.length; i++) {
      const ch = expr[i]
      if (quote) {
        if (ch === quote) {
          if (expr[i + 1] === quote) {
            i++
          } else {
            quote = null
          }
        }
        continue
      }
      if (ch === "'" || ch === '"') {
        quote = ch
      } else if (ch === '(') {
        depth++
      } else if (ch === ')') {
        depth--
        if (depth === 0 && i < expr.length - 1) {
          wrapsEntireExpr = false
          break
        }
      }
    }
    if (!wrapsEntireExpr || depth !== 0 || quote !== null) break
    expr = expr.slice(1, -1).trim()
  }
  return expr
}

function splitTopLevelOperator(expression: string, operator: '||' | '&&'): string[] {
  const parts: string[] = []
  let depth = 0
  let quote: string | null = null
  let start = 0
  for (let i = 0; i < expression.length; i++) {
    const ch = expression[i]
    if (quote) {
      if (ch === quote) {
        if (expression[i + 1] === quote) {
          i++
        } else {
          quote = null
        }
      }
      continue
    }
    if (ch === "'" || ch === '"') {
      quote = ch
    } else if (ch === '(') {
      depth++
    } else if (ch === ')') {
      depth--
      if (depth < 0) return []
    } else if (depth === 0 && expression.slice(i, i + 2) === operator) {
      parts.push(expression.slice(start, i).trim())
      start = i + 2
      i++
    }
  }
  if (depth !== 0 || quote !== null) return []
  parts.push(expression.slice(start).trim())
  if (parts.some((part) => !part)) return []
  return parts
}

function hasDocsInternalOnlyRepositoryGuard(condition?: string): boolean {
  if (typeof condition !== 'string') return false
  const expr = unwrapOuterParens(
    condition
      .trim()
      .replace(/^\$\{\{\s*([\s\S]*?)\s*\}\}$/, '$1')
      .trim(),
  )
  if (!expr) return false

  const orBranches = splitTopLevelOperator(expr, '||')
  if (orBranches.length === 0) return false
  if (orBranches.length > 1) {
    return orBranches.every((branch) => hasDocsInternalOnlyRepositoryGuard(branch))
  }

  const andConjuncts = splitTopLevelOperator(expr, '&&')
  if (andConjuncts.length === 0) return false
  if (andConjuncts.length > 1) {
    return andConjuncts.some((conjunct) => hasDocsInternalOnlyRepositoryGuard(conjunct))
  }

  return exactDocsInternalRepoEqualityRegex.test(expr)
}

function isDirectCfsActionStep(step: WorkflowStep): boolean {
  return (step.uses || '').startsWith('github/cfs-at-github/npm@')
}

// A Copilot token in the step env means a script starts Copilot, even without a direct copilot call.
// update.ts starts Copilot with whichever supported token it gets, so match the launcher too.
function isAiStep(step: WorkflowStep): boolean {
  return (
    (step.uses || '').startsWith('actions/ai-inference@') ||
    /(^|\s)copilot\s+-/m.test(step.run || '') ||
    /\bsrc\/content-pipelines\/scripts\/update\.ts\b/.test(step.run || '') ||
    Object.hasOwn((step.env as Record<string, unknown> | undefined) ?? {}, 'COPILOT_GITHUB_TOKEN')
  )
}

function grantsIdToken(permissions: Record<string, string> | string | undefined): boolean {
  return (
    permissions === 'write-all' ||
    (typeof permissions === 'object' && permissions['id-token'] === 'write')
  )
}

// A Copilot token set at workflow or job scope reaches every step in the job.
function jobRunsShellAiStepWithIdToken(data: WorkflowMeta['data'], job: WorkflowJob): boolean {
  if (!grantsIdToken(job.permissions ?? data.permissions)) return false
  const inheritsCopilotToken = [data.env, job.env].some(
    (env) => env && Object.hasOwn(env, 'COPILOT_GITHUB_TOKEN'),
  )
  return (job.steps || []).some(
    (step) => Boolean(step.run) && (inheritsCopilotToken || isAiStep(step)),
  )
}

function isCfsSetupStep(step: WorkflowStep): boolean {
  const action = (step.uses || '').replace(/\/+$/, '')
  return action.endsWith('/node-npm-setup-cfs') || isDirectCfsActionStep(step)
}

const cfsSetupWorkflows = workflows.filter(({ data }) =>
  Object.values(data.jobs).some((job) => job.steps?.some(isCfsSetupStep)),
)

const scheduledWorkflows = workflows.filter(({ data }) => data.on.schedule)

// Unattended triggers need explicit Slack and issue alerts because no human watches the run.
// Pull request, workflow dispatch, workflow call, and merge group triggers are attended.
//
// Treat issues and issue_comment as unattended only for docs-internal jobs.
// Jobs gated by if: github.repository == 'github/docs' surface failures on the public issue
// or comment, so another alert issue would duplicate that signal.
const ALWAYS_UNATTENDED_TRIGGERS = ['schedule', 'workflow_run', 'repository_dispatch', 'push']
const DOCS_INTERNAL_ONLY_UNATTENDED_TRIGGERS = ['issues', 'issue_comment']

function jobIsPublicDocsScoped(job: WorkflowJob): boolean {
  return typeof job.if === 'string' && /github\.repository\s*==\s*['"]github\/docs['"]/.test(job.if)
}

function jobRequiresFailureAlerts(workflow: WorkflowMeta, job: WorkflowJob): boolean {
  const triggers = workflow.data.on || {}
  if (ALWAYS_UNATTENDED_TRIGGERS.some((t) => (triggers as Record<string, unknown>)[t])) {
    return true
  }
  if (
    !jobIsPublicDocsScoped(job) &&
    DOCS_INTERNAL_ONLY_UNATTENDED_TRIGGERS.some((t) => (triggers as Record<string, unknown>)[t])
  ) {
    return true
  }
  return false
}

// Workflows with steps are the candidate set. Each alert test filters jobs by trigger.
const alertWorkflows = workflows.filter(({ data }) =>
  Object.values(data.jobs).some((job) => job.steps),
)

const dailyWorkflows = scheduledWorkflows
  // purge-fastly.yml soft-purges daily at 02:20 UTC, outside the standard 16:20 slot.
  .filter(({ filename }) => filename !== 'purge-fastly.yml')
  // The non-employee digest runs every day, including weekends.
  .filter(({ filename }) => filename !== 'notify-non-employee-comments.yml')
  .filter(({ data }) =>
    data.on.schedule!.find(({ cron }: { cron: string }) => /^20 \d{1,2} /.test(cron)),
  )

// Weekly workflows use one day-of-week digit, such as "20 16 * * 1".
const weeklyWorkflows = dailyWorkflows.filter(({ data }) =>
  data.on.schedule!.find(({ cron }: { cron: string }) => /^20 16 \* \* \d$/.test(cron)),
)

describe('GitHub Actions workflows', () => {
  test('Copilot setup does not fetch private early-access content', () => {
    const workflow = workflows.find(({ filename }) => filename === 'copilot-setup-steps.yml')!
    const steps = workflow.data.jobs['copilot-setup-steps'].steps
    expect(steps.map((step) => step.uses)).not.toContain('./.github/actions/get-docs-early-access')
    expect(steps.map((step) => step.with?.repository)).not.toContain('github/docs-early-access')
  })

  test.each(cfsSetupWorkflows)('passes CFS variables at workflow scope $filename', ({ data }) => {
    for (const job of Object.values(data.jobs)) {
      for (const step of job.steps || []) {
        if (isCfsSetupStep(step)) {
          expect(step.with).toEqual(cfsWorkflowInputs)
        }
      }
    }
  })

  test.each(cfsSetupWorkflows)('requires CFS job permissions and scope $filename', ({ data }) => {
    for (const job of Object.values(data.jobs)) {
      if (!job.steps?.some(isCfsSetupStep)) continue
      // CFS jobs list scopes explicitly, never write-all.
      expect(typeof (job.permissions ?? data.permissions)).toBe('object')
      const permissions = (job.permissions ?? data.permissions) as Record<string, string>
      expect(permissions['id-token']).toBe('write')
      expect(['read', 'write']).toContain(permissions.contents)
      expect(hasDocsInternalOnlyRepositoryGuard(job.if)).toBe(true)

      const directIndex = job.steps.findIndex(isDirectCfsActionStep)
      if (directIndex > -1) {
        const setupNodeIndex = job.steps.findIndex((step) =>
          (step.uses || '').startsWith('actions/setup-node@'),
        )
        expect(setupNodeIndex).toBeGreaterThan(-1)
        expect(setupNodeIndex).toBeLessThan(directIndex)
        expect(job.steps[setupNodeIndex].with?.['package-manager-cache']).toBe(false)
        expect(job.steps[setupNodeIndex].with?.cache).toBeUndefined()
      }
    }
  })

  test.each(cfsSetupWorkflows)(
    'removes CFS credentials before AI steps run $filename',
    ({ data }) => {
      const isCfsCleanupStep = (step: WorkflowStep) =>
        (step.run || '').includes('rm -rf "$(dirname "$NPM_CONFIG_USERCONFIG")"')
      for (const job of Object.values(data.jobs)) {
        const steps = job.steps || []
        const setupIndex = steps.findIndex(isCfsSetupStep)
        if (setupIndex === -1) continue
        for (const [aiIndex, step] of steps.entries()) {
          if (aiIndex <= setupIndex || !isAiStep(step)) continue
          const cleanupIndex = steps.findIndex(isCfsCleanupStep)
          expect(cleanupIndex).toBeGreaterThan(setupIndex)
          expect(cleanupIndex).toBeLessThan(aiIndex)
        }
      }
    },
  )

  // Same-user code can read the OIDC request variables from its parent shell, so env -u isn't enough.
  test.each(workflows)('runs shell AI steps without id-token: write $filename', ({ data }) => {
    for (const job of Object.values(data.jobs)) {
      expect(jobRunsShellAiStepWithIdToken(data, job)).toBe(false)
    }
  })

  test('shell AI step guard covers the update.ts launcher, inherited tokens, and write-all', () => {
    const updateStep = { run: 'npx tsx src/content-pipelines/scripts/update.ts' }
    const otherStep = { run: 'npm run lint' }
    const data = { name: 'fixture', on: {}, permissions: { contents: 'read' }, jobs: {} }
    const idTokenJob = { permissions: { 'id-token': 'write' }, steps: [updateStep] }
    const otherJob = { ...idTokenJob, steps: [otherStep] }

    expect(jobRunsShellAiStepWithIdToken(data, otherJob)).toBe(false)
    expect(jobRunsShellAiStepWithIdToken(data, idTokenJob)).toBe(true)
    expect(
      jobRunsShellAiStepWithIdToken(data, {
        ...idTokenJob,
        steps: [{ ...updateStep, env: { GH_TOKEN: 'x' } }],
      }),
    ).toBe(true)
    expect(
      jobRunsShellAiStepWithIdToken(data, { ...otherJob, env: { COPILOT_GITHUB_TOKEN: 'x' } }),
    ).toBe(true)
    expect(
      jobRunsShellAiStepWithIdToken({ ...data, env: { COPILOT_GITHUB_TOKEN: 'x' } }, otherJob),
    ).toBe(true)
    expect(
      jobRunsShellAiStepWithIdToken(data, {
        permissions: 'write-all',
        steps: [{ ...otherStep, env: { COPILOT_GITHUB_TOKEN: 'x' } }],
      }),
    ).toBe(true)
  })

  test('CFS regression guards cover direct calls and reject weak repository guards', () => {
    expect(cfsSetupWorkflows.some(({ filename }) => filename === 'changelog-agent.yml')).toBe(true)
    expect(
      cfsSetupWorkflows.some(({ data }) =>
        Object.values(data.jobs).some((job) => job.steps?.some(isDirectCfsActionStep)),
      ),
    ).toBe(true)

    expect(hasDocsInternalOnlyRepositoryGuard("github.repository == 'github/docs-internal'")).toBe(
      true,
    )
    expect(
      hasDocsInternalOnlyRepositoryGuard(
        "${{ always() && github.repository == 'github/docs-internal' && (a || b) }}",
      ),
    ).toBe(true)
    expect(hasDocsInternalOnlyRepositoryGuard(undefined)).toBe(false)
    expect(hasDocsInternalOnlyRepositoryGuard("github.repository == 'github/docs'")).toBe(false)
    expect(
      hasDocsInternalOnlyRepositoryGuard(
        "github.repository == 'github/docs-internal' || github.repository == 'github/docs'",
      ),
    ).toBe(false)
    expect(
      hasDocsInternalOnlyRepositoryGuard(
        "github.repository == 'github/docs-internal' || github.event_name == 'workflow_dispatch'",
      ),
    ).toBe(false)
    expect(
      hasDocsInternalOnlyRepositoryGuard("!(github.repository == 'github/docs-internal')"),
    ).toBe(false)
    expect(
      hasDocsInternalOnlyRepositoryGuard(
        "${{ !(always() && github.repository == 'github/docs-internal') }}",
      ),
    ).toBe(false)
    expect(
      hasDocsInternalOnlyRepositoryGuard(
        "always() && !(always() && github.repository == 'github/docs-internal')",
      ),
    ).toBe(false)
    expect(
      hasDocsInternalOnlyRepositoryGuard(
        "always() && (github.repository == 'github/docs-internal' || github.event_name == 'workflow_dispatch')",
      ),
    ).toBe(false)
    expect(
      hasDocsInternalOnlyRepositoryGuard(
        "always() && (a || (b && github.repository == 'github/docs-internal'))",
      ),
    ).toBe(false)
    expect(
      hasDocsInternalOnlyRepositoryGuard(
        "((github.repository == 'github/docs-internal' && a) || (b && github.repository == 'github/docs-internal'))",
      ),
    ).toBe(true)
  })

  test('CFS composite forwards required inputs instead of reading workflow variables', () => {
    const action = load(
      fs.readFileSync(path.join(workflowsDir, '../actions/node-npm-setup-cfs/action.yml'), 'utf8'),
    ) as {
      inputs: Record<string, { required: boolean }>
      runs: { steps: WorkflowStep[] }
    }
    const setupNodeIndex = action.runs.steps.findIndex((step) =>
      (step.uses || '').startsWith('actions/setup-node@'),
    )
    const configureIndex = action.runs.steps.findIndex(isDirectCfsActionStep)
    const installIndex = action.runs.steps.findIndex(
      (step) => typeof step.run === 'string' && /\bnpm\s+ci\b/.test(step.run),
    )
    const configure = action.runs.steps[configureIndex]
    expect(setupNodeIndex).toBeGreaterThan(-1)
    expect(configureIndex).toBeGreaterThan(setupNodeIndex)
    expect(installIndex).toBeGreaterThan(configureIndex)
    expect(action.runs.steps[setupNodeIndex].with?.['package-manager-cache']).toBe(false)
    expect(action.runs.steps[setupNodeIndex].with?.cache).toBeUndefined()
    expect(configure?.uses).toMatch(actionHashRegexp)
    for (const input of Object.keys(cfsWorkflowInputs)) {
      expect(action.inputs[input].required).toBe(true)
      expect(configure?.with?.[input]).toBe(`\${{ inputs.${input} }}`)
    }
    expect(JSON.stringify(action.runs)).not.toMatch(/\$\{\{\s*vars\./)
  })

  test('CFS cache fingerprints setup actions in either checkout location', () => {
    const action = load(
      fs.readFileSync(path.join(workflowsDir, '../actions/node-npm-setup-cfs/action.yml'), 'utf8'),
    ) as { runs: { steps: WorkflowStep[] } }
    const key = action.runs.steps.find((step) => step.id === 'cache-node_modules')?.with?.key
    expect(typeof key).toBe('string')
    const patterns = [...String(key).matchAll(/hashFiles\(([^)]+)\)/g)]
      .flatMap(([, args]) => [...args.matchAll(/'([^']+)'/g)].map(([, pattern]) => pattern))
      .filter((pattern) => pattern.endsWith('/action.yml'))
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'cfs-action-cache-'))
    const actionPaths = [
      '.github/actions/node-npm-setup-cfs/action.yml',
      '.workflow-actions/.github/actions/node-npm-setup-cfs/action.yml',
    ]
    try {
      for (const actionPath of actionPaths) {
        const fullpath = path.join(directory, actionPath)
        fs.mkdirSync(path.dirname(fullpath), { recursive: true })
        fs.writeFileSync(fullpath, 'name: Test setup action\n')
      }
      expect(walkSync(directory, { globs: patterns, directories: false }).sort()).toEqual(
        actionPaths.sort(),
      )
    } finally {
      fs.rmSync(directory, { recursive: true })
    }
  })

  test('release PM setup uses the workflow revision while keeping the release PR checkout', () => {
    const workflow = workflows.find(({ filename }) => filename === 'notify-release-pms.yml')!
    const steps = workflow.data.jobs.notify.steps
    const releaseCheckout = steps.find(
      (step) => checkoutRegexp.test(step.uses || '') && !step.with?.path,
    )
    expect(releaseCheckout?.with?.ref).toBe('${{ steps.pr-ref.outputs.ref }}')

    const setupIndex = steps.findIndex(
      (step) => step.uses === './.workflow-actions/.github/actions/node-npm-setup-cfs',
    )
    expect(setupIndex).toBeGreaterThan(-1)
    const actionCheckout = steps
      .slice(0, setupIndex)
      .find(
        (step) => checkoutRegexp.test(step.uses || '') && step.with?.path === '.workflow-actions',
      )
    expect(actionCheckout?.with).toMatchObject({
      ref: '${{ github.workflow_sha }}',
      'sparse-checkout': '.github/actions/node-npm-setup-cfs',
      'persist-credentials': false,
    })
  })

  test.each(allUsedActions)('requires specific hash: %p', (actionName) => {
    const matchesGitHubOwnedActions = githubOwnedActionsRegex.test(actionName)
    const matchesActionHash = actionHashRegexp.test(actionName)
    const matchesInternalReusableWorkflow = internalReusableWorkflowRegexp.test(actionName)
    expect(matchesGitHubOwnedActions || matchesActionHash || matchesInternalReusableWorkflow).toBe(
      true,
    )
  })

  test.each(scheduledWorkflows)(
    'schedule workflow runs at 20 minutes past $filename',
    ({ data }) => {
      for (const { cron } of data.on.schedule!) {
        expect(cron).toMatch(/^20/)
      }
    },
  )

  test.each(dailyWorkflows)(
    'daily scheduled workflows run at 16:20 UTC / 8:20 PST $filename',
    ({ data }) => {
      for (const { cron } of data.on.schedule!) {
        const hour = cron.match(/^20 ([^*\s]+)/)![1]
        expect(hour).toEqual('16')
      }
    },
  )

  test.each(dailyWorkflows)('daily scheduled workflows only run Mon-Fri $filename', ({ data }) => {
    for (const { cron } of data.on.schedule!) {
      const fields = cron.trim().split(/\s+/)
      const dayOfWeek = fields[4]
      // Day-of-week must be a weekday digit, 1 through 5, or a range within it.
      expect(dayOfWeek).toMatch(/^[1-5](-[1-5])?$/)
    }
  })

  test.each(weeklyWorkflows)('weekly scheduled workflows run on Monday $filename', ({ data }) => {
    for (const { cron } of data.on.schedule!) {
      const fields = cron.trim().split(/\s+/)
      const dayOfWeek = fields[4]
      // Day-of-week must be 1 for Monday.
      expect(dayOfWeek).toBe('1')
    }
  })

  test.each(workflows)(
    'contains contents:read permissions when permissions are used $filename',
    ({ data }) => {
      if (data.permissions) {
        expect(permissionsRegexp.test(data.permissions.contents)).toBe(true)
      }
    },
  )

  test.each(workflows)('limits repository scope $filename', ({ data }) => {
    for (const condition of Object.values(data.jobs).map((job) => job.if)) {
      expect(condition).toContain('github.repository')
    }
  })

  test.each(alertWorkflows)('unattended workflows slack alert on fail $filename', (workflow) => {
    const { filename, data } = workflow
    for (const [name, job] of Object.entries(data.jobs)) {
      if (!jobRequiresFailureAlerts(workflow, job)) continue
      if (!job.steps.find((step: WorkflowStep) => step.uses === './.github/actions/slack-alert')) {
        throw new Error(`Job ${filename} # ${name} missing slack alert on fail`)
      }
    }
  })

  test.each(alertWorkflows)(
    'unattended workflows create failure issue on fail $filename',
    (workflow) => {
      const { filename, data } = workflow
      for (const [name, job] of Object.entries(data.jobs)) {
        if (!jobRequiresFailureAlerts(workflow, job)) continue
        if (
          !job.steps.find(
            (step: WorkflowStep) => step.uses === './.github/actions/create-workflow-failure-issue',
          )
        ) {
          throw new Error(`Job ${filename} # ${name} missing create-workflow-failure-issue on fail`)
        }
      }
    },
  )

  test.each(alertWorkflows)(
    'performs a checkout before calling composite action $filename',
    (workflow) => {
      const { filename, data } = workflow
      for (const [name, job] of Object.entries(data.jobs)) {
        if (!jobRequiresFailureAlerts(workflow, job)) continue
        if (!job.steps.find((step: WorkflowStep) => checkoutRegexp.test(step.uses || ''))) {
          throw new Error(
            `Job ${filename} # ${name} missing a checkout before calling the composite action`,
          )
        }
      }
    },
  )

  // A long-lived shared personal access token, DOCS_BOT_PAT_BASE, must never pass to a
  // local composite action, uses: ./..., inside a pull_request_target workflow. That
  // trigger exposes repository secrets even for fork PRs from anonymous outside
  // contributors, and the local action lives in the checked-out PR workspace, so a
  // malicious fork PR could rewrite it to exfiltrate the token.
  // Use a short-lived, scoped GitHub App token instead.
  //
  // Plain pull_request workflows stay out of scope because they do not expose secrets to fork PRs.
  // Workflows such as get-docs-early-access intentionally pass DOCS_BOT_PAT_BASE to local actions
  // on same-repo pull requests, where contributors already have write access.
  const pullRequestTargetWorkflows = workflows.filter(({ data }) => {
    const on = (data.on || {}) as Record<string, unknown>
    // Check key presence because YAML parses a trigger with no nested value as null.
    return 'pull_request_target' in on
  })

  test.each(pullRequestTargetWorkflows)(
    'does not pass DOCS_BOT_PAT_BASE to a local composite action in $filename',
    ({ filename, data }) => {
      for (const [name, job] of Object.entries(data.jobs)) {
        for (const step of job.steps || []) {
          const usesLocalAction = typeof step.uses === 'string' && step.uses.startsWith('./')
          if (!usesLocalAction || !step.with) continue
          const passesPat = Object.values(step.with).some(
            (value) => typeof value === 'string' && value.includes('DOCS_BOT_PAT_BASE'),
          )
          if (passesPat) {
            throw new Error(
              `Job ${filename} # ${name} passes DOCS_BOT_PAT_BASE into local action ${step.uses}; ` +
                `pull_request_target workflows must use a scoped GitHub App token instead`,
            )
          }
        }
      }
    },
  )
})
