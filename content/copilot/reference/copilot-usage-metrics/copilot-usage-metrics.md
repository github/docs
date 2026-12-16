---
title: Copilot dashboard metrics
allowTitleToDifferFromFilename: true
shortTitle: Dashboard metrics
intro: 'Look up the metrics shown in the {% data variables.product.prodname_copilot_short %} usage, impact, and code generation dashboards.'
permissions: '{% data reusables.copilot.usage-metrics-permissions %}'
versions:
  fpt: '*'
  ghec: '*'
category:
  - Copilot usage metrics
  - Understand available data
  - Track Copilot usage
contentType: reference
docsTeamMetrics:
  - copilot-usage-metrics
---

The {% data variables.product.prodname_copilot_short %} usage metrics dashboards are available at the enterprise and organization level. This reference defines the metrics in each dashboard.

To access the dashboard and export NDJSON reports, see [AUTOTITLE](/copilot/how-tos/administer-copilot/view-usage-and-adoption).

<!-- Anchors preserve links to API field definitions previously included in this article. -->
<a name="api-and-export-fields"></a>
<a name="ai-adoption-phase-fields"></a>
<a name="report-identification-fields"></a>
<a name="per-user-report-fields"></a>
<a name="aggregated-enterprise-and-organization-report-fields"></a>
<a name="28-day-report-fields"></a>
<a name="copilot-feature-engagement-fields"></a>
<a name="user-teams-fields"></a>
<a name="repository-level-fields"></a>
<a name="repository-level-fields-api-only"></a>
<a name="activity-breakdown-objects"></a>
<a name="copilot-cli-metrics-fields"></a>
<a name="customization-fields-api-only"></a>
<a name="copilot-cli-customization-fields-api-only"></a>
<a name="copilot-app-metrics-fields"></a>
<a name="metrics-fields-for-the-copilot-app"></a>
<a name="byok-metrics-fields"></a>
<a name="comparing-byok-and-copilot-hosted-usage"></a>
<a name="vs-code-agents-window-metrics-fields"></a>
<a name="agent-apps-metrics-fields"></a>
<a name="client-metrics-fields"></a>
<a name="pull-request-activity-fields"></a>
<a name="pull-request-review-time-fields"></a>
<a name="copilot-code-review-outcome-fields"></a>
<a name="how-comments-are-counted"></a>
<a name="breakdown-arrays"></a>
<a name="breakdown-dimension-values"></a>

For related information, see:

* Guidance on what the metrics suggest and how to act on them: [AUTOTITLE](/copilot/reference/copilot-usage-metrics/interpret-copilot-metrics).
* Supported clients and data collection requirements: [AUTOTITLE](/copilot/reference/copilot-usage-metrics/usage-metrics-coverage).
* Repository-level dashboard metrics, including pull request activity and {% data variables.copilot.copilot_code-review_short %} outcomes: [AUTOTITLE](/copilot/reference/copilot-usage-metrics/repository-insights-metrics).
* AI adoption phase definitions and classification rules: [AUTOTITLE](/copilot/reference/copilot-usage-metrics/ai-adoption-phases).
* API report and NDJSON export fields: [AUTOTITLE](/copilot/reference/copilot-usage-metrics/metrics-api-fields). Dashboard labels don't always match API field names, and some metrics are available only in one source.

## {% data variables.product.prodname_copilot_short %} usage dashboard metrics

These metrics appear in the {% data variables.product.prodname_copilot_short %} usage dashboard. These charts do **not** include {% data variables.copilot.copilot_cli_short %} usage.

| Metric | Description |
|:--|:--|
| Agent adoption | Percentage of {% data variables.product.prodname_copilot_short %}-licensed active users who tried an agent in the current calendar month. |
| Average chat requests per active user | Average number of chat requests per active user. |
| Code completions (suggested/accepted) | Total number of inline code suggestions shown and accepted. |
| Code completion acceptance rate | Percentage of suggestions accepted by users. |
| Daily active users | Number of unique users who used {% data variables.product.prodname_copilot_short %} on a given day. |
| Weekly active users | Number of unique users who used {% data variables.product.prodname_copilot_short %} during a seven-day window. |
| Total active users | Licensed users active in the current calendar month. |
| Language usage | Distribution of programming languages used with {% data variables.product.prodname_copilot_short %}. |
| Language usage per day | Daily breakdown of languages used. |
| Model usage | Distribution of AI models used for chat. |
| Model usage per day | Daily breakdown of chat model usage. |
| Model usage per chat mode | Model usage by {% data variables.product.prodname_copilot_short %} feature (ask, edit, plan, agent). |
| Model usage per language | Distribution of languages broken down by model. |
| Most used chat model | The most frequently used chat model in the last 28 days. |
| Requests per chat mode | Number of chat requests by mode (ask, edit, plan, agent). |

## Impact dashboard metrics

These metrics appear in the impact dashboard, which groups users into adoption cohorts and connects that adoption to pull request output.

| Metric | Description |
|:--|:--|
| Adoption cohort distribution | Share of licensed users grouped into each adoption phase (Chat-first users, Phase 1, Phase 2, Phase 3) for the period. Chat-first users correspond to the `No Cohort` value in the API. |
| Feature engagement | Number of active users who engaged with each included {% data variables.product.prodname_copilot_short %} feature on at least two distinct days during the inclusive 28-day window. |
| Adoption multiplier | Compares engaged users (Phase 1, 2, or 3) against chat-first users on code shipped (pull requests merged per user per month) and time to merge pull requests. The code-shipped multiplier divides the engaged group's merge rate by the chat-first group's merge rate. For example, 20 pull requests per user per month divided by 10 gives a 2x multiplier. |
| Potential return on investment | Compares monthly {% data variables.product.prodname_copilot_short %} cost per developer, cost as a percentage of developer compensation, and average pull requests per developer per month between chat-first and code-first users (Phases 0-1) and agent-first users (Phases 2-3). Available only in the dashboard, not in the API or NDJSON exports. |
| Engagement trends | How the organization's adoption cohort mix and pull request throughput (total pull requests merged per month) have changed over the last six months. |
| Industry comparison | Compares agentic adoption and leverage with aggregated results from participating peers. For definitions, eligibility, and privacy protections, see [AUTOTITLE](/copilot/reference/copilot-usage-metrics/industry-comparisons). |
| Recommendations | Suggested actions, such as configuring {% data variables.copilot.copilot_cloud_agent %} or enabling {% data variables.copilot.copilot_code-review_short %}, based on the organization's current cohort distribution. |

Return-on-investment cost estimates are based on actual {% data variables.product.prodname_ai_credits_short %} consumption. Selecting a compensation band updates estimates that depend on developer compensation. Treat these figures as estimates, not exact financial results, and review them alongside the adoption multiplier's code-shipped and time-to-merge comparisons.

<!-- Anchor preserves links to classification guidance previously included in this article. -->
<a name="classification-logic"></a>

### AI adoption phases

Users are assigned the highest phase they qualify for, based on engagement on at least two distinct days within the trailing 28-day window. A user can be active and still appear as "Chat-first" if their activity doesn't qualify them for a phase.

## Code generation dashboard metrics

These metrics appear in the code generation dashboard and provide a breakdown of how code is being generated across user-initiated and agent-initiated activity. All values are derived from lines of code (LoC) added or deleted in the IDE.

| Metric | Description |
|:--|:--|
| Lines of code changed with AI | Total lines of code added and deleted across all modes in the last 28 days. |
| Agent contribution | Percentage of lines of code added and deleted by agents (including edit, agent, and custom modes) in the last 28 days. |
| Average lines deleted by agent | Average number of lines automatically deleted by agents on behalf of active users during the current calendar month. |
| Daily total of lines added and deleted | Total number of lines added to and deleted from the codebase across all modes for each day. |
| User-initiated code changes | Lines suggested or manually added by users through code completions and chat panel actions (insert, copy, or apply). |
| Agent-initiated code changes | Lines automatically added to or deleted from the codebase by agents on behalf of users across edit, agent, and custom modes. |
| User-initiated code changes per model | User-initiated lines of code, grouped by model used in the IDE. |
| Agent-initiated code changes per model | Agent-initiated lines of code, grouped by model performing the agent actions. |
| User-initiated code changes per language | User-initiated lines of code, grouped by programming language. |
| Agent-initiated code changes per language | Agent-initiated lines of code, grouped by programming language. |
