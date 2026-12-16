---
title: Copilot AI adoption phases
allowTitleToDifferFromFilename: true
shortTitle: AI adoption phases
intro: 'Understand how developers are grouped into adoption phases in the {% data variables.product.prodname_copilot_short %} impact dashboard and usage metrics reports.'
permissions: '{% data reusables.copilot.usage-metrics-permissions %}'
versions:
  fpt: '*'
  ghec: '*'
category:
  - Copilot usage metrics
  - Understand available data
  - Track Copilot usage
contentType: reference
---

The {% data variables.product.prodname_copilot_short %} impact dashboard groups users into adoption cohorts based on the features they engage with. The same classification applies to enterprise and organization API reports, including 1-day and 28-day reports.

## How users are classified

A user is engaged with a feature when they use it on at least two distinct days within the trailing 28-day window. A user is assigned the highest phase they qualify for. They don't need to qualify for earlier phases first.

| Phase | Engagement criteria |
|:--|:--|
| Chat-first users (`No Cohort` in the API) | The user isn't engaged with any feature that qualifies for a phase. This doesn't mean the user is inactive. They can still use {% data variables.product.prodname_copilot_short %} regularly and consume premium requests. |
| Phase 1: Code first | Engaged with inline code completions or agent edits written directly to files. |
| Phase 2: Agent first | Engaged with exactly one of these agent surfaces: {% data variables.copilot.copilot_cli_short %}, {% data variables.copilot.copilot_cloud_agent %}, or {% data variables.copilot.copilot_code-review_short %}. Active and passive {% data variables.copilot.copilot_code-review_short %} count together as a single surface. |
| Phase 3: Multi-agent | Engaged with the {% data variables.copilot.github_copilot_app_short %}, or with two or more of the agent surfaces listed for Phase 2. |

Only the first-party agent surfaces listed in the table affect a user's phase. Activity from partner-built {% data variables.copilot.agent_apps %} doesn't affect the phase.

Phase assignment is recalculated each day using the trailing 28-day window. A user's phase can change as older activity leaves the window, even if their current habits haven't changed. This is expected behavior, not a data error.

## Why active users can appear as chat-first

Using IDE chat or agent mode doesn't qualify a user for Phase 1 unless it produces inline code completion or agent edit activity. For example, asking a question in agent mode without letting {% data variables.product.prodname_copilot_short %} edit files records conversational activity, not an agent edit. Copying code out of a chat response also doesn't produce either qualifying signal.

A user whose activity is entirely conversational stays in the chat-first group, even though they are actively using {% data variables.product.prodname_copilot_short %} and can still incur premium request usage.

## Classification signals in API reports

Classification uses feature-level engagement over the 28-day window. A single day's `used_*` indicators do not establish engagement, and `code_acceptance_activity_count` is not used for classification. This count includes chat-based acceptances, such as "apply to file" and the **Copy** button, that aren't inline completion activity.

| Qualifying activity | API signal |
|:--|:--|
| Inline code completions | `code_completion` value of the `feature` dimension |
| Agent edits written directly to files | `agent_edit` value of the `feature` dimension |
| {% data variables.copilot.copilot_cli_short %} | `copilot_cli` value of the `feature` dimension |
| {% data variables.copilot.copilot_cloud_agent %} | `used_copilot_cloud_agent` |
| {% data variables.copilot.copilot_code-review_short %} | `used_copilot_code_review_active` or `used_copilot_code_review_passive` |
| {% data variables.copilot.github_copilot_app_short %} | `copilot_app` value of the `feature` dimension |

Conversational agent-mode activity is recorded as `chat_panel_agent_mode`, not `agent_edit`.

For the phase objects and population counts in API reports, see [AI adoption phase fields](/copilot/reference/copilot-usage-metrics/metrics-api-fields#ai-adoption-phase-fields). For guidance on using cohort trends to plan enablement, see [AUTOTITLE](/copilot/reference/copilot-usage-metrics/interpret-copilot-metrics).
