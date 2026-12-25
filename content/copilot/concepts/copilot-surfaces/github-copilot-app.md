---
title: GitHub Copilot app
shortTitle: GitHub Copilot app
intro: 'The {% data variables.copilot.github_copilot_app %} is a desktop application for agent-driven development that brings parallel workstreams, {% data variables.product.github %} integration, and PR lifecycle management into one place.'
product: '{% data reusables.gated-features.github-app %}<br>{% data reusables.copilot.github-app-download-button %}'
versions:
  feature: copilot
contentType: concepts
redirect_from:
  - /copilot/concepts/agents/github-app
  - /copilot/concepts/agents/github-copilot-app
category:
  - Learn about Copilot
---

## Introduction

The {% data variables.copilot.github_copilot_app %} is a desktop application purpose-built for agent-driven development. It gives you a single place to direct AI agents across parallel workstreams, work with {% data variables.product.github %} issues and pull requests, and manage the full development lifecycle—without context-switching between terminals, IDEs, and browser tabs.

The app is built on {% data variables.copilot.copilot_cli %} and integrates natively with {% data variables.product.github %}, so your repositories, branches, and CI pipelines work out of the box. It's designed for workflows where you want to run multiple agents in parallel and stay focused on directing work rather than doing it all yourself.

## Availability

{% data reusables.gated-features.github-app %} For {% data variables.copilot.copilot_business_short %} and {% data variables.copilot.copilot_enterprise_short %} users, the {% data variables.copilot.github_copilot_app %} policy must remain enabled. This policy is enabled by default and is separate from the {% data variables.copilot.copilot_cli_short %} policy.

## Supported operating systems

The {% data variables.copilot.github_copilot_app %} supports the following operating systems:

* macOS
* Linux
* Windows

On Windows, you can also run agent sessions inside a Windows Subsystem for Linux (WSL) 2 distribution. See [AUTOTITLE](/copilot/how-tos/github-copilot-app/agent-sessions#running-sessions-in-wsl).

## Benefits of using the {% data variables.copilot.github_copilot_app %}

* **Work in parallel.** Run multiple agent sessions at the same time, each on its own branch, so you can make progress on several tasks without waiting for one to finish.
* **Stay in one place.** Triage issues, direct agents, review changes, and land pull requests without switching between your terminal, IDE, and browser.
* **Start fast.** The app connects to {% data variables.product.github %} natively—your repositories, branches, issues and pull requests work out of the box with no additional setup.
* **Stay in control.** Choose how much autonomy to give agents, from fully collaborative to fully autonomous, and adjust the model and reasoning effort for each session.
* **Collaborate on a shared surface.** Use canvases to create custom interfaces where people and agents can collaborate.

## What can I do with the {% data variables.copilot.github_copilot_app %}?

* **Projects:** Give {% data variables.product.prodname_copilot_short %} a goal and let it coordinate the work. Projects can span one or more repositories or focus on tasks that don't require a repository. Within a project, you can track progress, share context, review artifacts, and set up recurring tasks. For more information, see [AUTOTITLE](/copilot/how-tos/github-copilot-app/working-with-projects).
* **Parallel workspaces:** Run multiple isolated agent sessions simultaneously, each with a dedicated git worktree and branch. You can run a session in a cloud sandbox, or configure a local sandbox to restrict the resources available to agent-run tools on your machine. For more information, see [AUTOTITLE](/copilot/how-tos/github-copilot-app/agent-sessions#using-cloud-and-local-sandboxes).
* **Cloud sessions:** Run a session in a cloud sandbox so it doesn't use your machine. Because the session runs in the cloud, you can follow and steer it from any {% data variables.product.prodname_copilot_short %} client. For example, you can start work in the {% data variables.copilot.github_copilot_app %}, steer it from {% data variables.product.prodname_mobile %} while away, then pick it back up in the {% data variables.copilot.github_copilot_app %} or another client. For more information, see [AUTOTITLE](/copilot/concepts/security-governance-and-network-settings/about-cloud-sandboxes).
* **Session modes:** Choose how you work with agents: Interactive (collaborative), Plan (agent plans, you approve), or Autopilot (fully autonomous). You can also select from multiple LLMs and adjust reasoning effort for each session.
* **Model selection:** Select from multiple LLMs, including models from your own provider using bring your own key (BYOK), and adjust reasoning effort for each session.
* **{% data variables.product.github %} integration:** Browse and find issues, start sessions from them, create and close pull requests, review pull requests, view CI check results, and search across your repositories—all within the app.
* **Azure DevOps integration:** Enable the Azure DevOps integration in the app settings to work with Azure DevOps repositories and review and complete pull requests without leaving the app. See [AUTOTITLE](/copilot/how-tos/github-copilot-app/manage-azure-devops-work).
* **Customizations:** Configure and use global instructions, MCP servers, and agent skills.
* **Automations:** Save recurring agent tasks and run them on a schedule or on demand.
* **Chats:** Brainstorm in a conversation mode without creating a dedicated branch or workspace.
* **Session history:** Use `/chronicle` to get insights from previous sessions, including work you started in the app.
* **Interactive charts:** Ask {% data variables.product.prodname_copilot_short %} to visualize data, then switch chart types, copy or download the chart as a PNG, or open it in the side panel. See [AUTOTITLE](/copilot/how-tos/github-copilot-app/agent-sessions#creating-interactive-charts).
* **Canvases:** Open custom, agent-driven artifacts and interfaces where people and agents can collaborate.
* **Office files:** Create and edit Word documents, Excel workbooks, and PowerPoint presentations with an agent directly in the app. Open an Office file in a canvas to work on it alongside the agent. See [AUTOTITLE](/copilot/how-tos/github-copilot-app/working-with-office-files).
* **Browser use:** Allow {% data variables.product.prodname_copilot_short %} to interact with websites as part of a task. For more information, see [AUTOTITLE](/copilot/how-tos/github-copilot-app/browser-use).
* **Computer use:** Allow {% data variables.product.prodname_copilot_short %} to interact with desktop applications in local sessions on macOS, Windows, and Linux, or in a cloud sandbox, including legacy and GUI-only software that do not provide an API, command-line interface, or MCP integration. For more information, see [AUTOTITLE](/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/computer-use).

## The {% data variables.copilot.github_copilot_app %} workflow

Connect a repository or local folder to the app, then start agent sessions to work on it. Sessions are grouped by repository in the sidebar.

A typical workflow in the {% data variables.copilot.github_copilot_app %} looks like this:

1. Start a new agent session in a repository or local folder, or browse issues in a repository and start a session from an issue.
1. Choose a session mode—Interactive, Plan, or Autopilot—and select a model.
1. Describe the task and let the agent create a branch, write code, and run tests.
1. Review the agent's changes, provide feedback, and iterate.
1. Create a pull request, leave a review, check whether CI passed, and merge the PR—all from within the app.

You can run several of these workflows in parallel, each in its own workspace, and switch between them as needed.

## Optimizing AI usage in the {% data variables.copilot.github_copilot_app %}

Follow these practices to use {% data variables.product.prodname_ai_credits_short %} more efficiently in the app:

* **Match model capability to task complexity.** Use lighter models for straightforward changes and higher-capability models for complex debugging, design decisions, and multi-step tasks.
* **Choose the right session mode for the stage of work.** Use **Plan** mode to validate scope and approach, use **Interactive** mode when you want tighter steering, and move to **Autopilot** when the task is well-defined.
* **Use chats to scope before opening a full session.** For early exploration, use **Chats** to clarify requirements and reduce rework before creating a dedicated session.
* **Start a new session when you switch tasks.** A new session keeps context focused and avoids carrying irrelevant history into unrelated work.
* **Use usage insights regularly.** Run `/chronicle cost tips` to find expensive patterns in your session usage and improve efficiency over time.

For more detailed optimization tips, see [AUTOTITLE](/copilot/tutorials/optimize-ai-usage).

## Providing feedback

To share feedback, click the **Give feedback** icon in the bottom-left corner of the app.

## Content exclusion

For {% data variables.copilot.copilot_business_short %} and {% data variables.copilot.copilot_enterprise_short %} users, the {% data variables.copilot.github_copilot_app %} respects content exclusion policies configured at the enterprise, organization, and repository levels. Excluded files are not used as context. For more information, see [AUTOTITLE](/copilot/concepts/context/content-exclusion).

## Public code

The {% data variables.copilot.github_copilot_app %} may generate code that is a match or near match of publicly available code, even if the "Suggestions matching public code" policy is set to "Block." See [AUTOTITLE](/copilot/how-tos/manage-your-account/manage-policies#enabling-or-disabling-suggestions-matching-public-code).

## Further reading

* [AUTOTITLE](/copilot/get-started/quickstart-copilot-app)
