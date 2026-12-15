---
title: Working with canvas extensions in the GitHub Copilot app
shortTitle: Canvas extensions
intro: 'Find or create a canvas for working with an agent in the {% data variables.copilot.github_copilot_app %}.'
allowTitleToDifferFromFilename: true
product: '{% data reusables.gated-features.github-app %}<br>{% data reusables.copilot.github-app-download-button %}'
versions:
  feature: copilot
contentType: how-tos
category:
  - Author and optimize with Copilot
  - Appetizers - Plan your plate
---

## About canvas extensions

A canvas is an interactive surface where you and an agent can work together in the {% data variables.copilot.github_copilot_app %}. For example, you can use a canvas to manage a triage board or review a plan. Canvases open in the app's right side panel.

While chat is useful for defining intent and discussing tasks, most work happens in work surfaces such as a terminal, a browser, a document, or a dashboard. Canvases allow you to collaborate with the agent directly in those work surfaces. Canvases are bidirectional: the agent can update the canvas while it works, and you can edit on that same surface.

Some canvases are built into the app. You can also find canvas extensions for specific workflows or create your own. A canvas extension can be included in a plugin alongside other capabilities, such as skills or MCP servers.

When you create a custom canvas, the agent builds its capabilities based on your prompt. You can ask the agent to add, remove, or revise those capabilities as your workflow changes.

For example, you can create an agentic kanban canvas where people use UI controls to create or move cards, and ask the agent to add agent-callable capabilities such as `get_board`, `add_card`, and `move_card`. This lets people and agents coordinate work from one shared board.

## Why use a canvas

Canvases give you and an agent a shared place to work beyond chat. You can use a canvas to:

* Ground the agent's work in a file or environment that fits your workflow.
* Steer or correct work directly on the surface, then continue with the agent.
* Inspect progress and results as visible changes, rather than relying only on chat responses.

## Example use cases

You can use built-in canvases or find or create canvas extensions for your needs or your team's needs. For example:

* **Office canvases:** Open and edit Word documents, Excel workbooks, and PowerPoint presentations yourself or with an agent. See [AUTOTITLE](/copilot/how-tos/github-copilot-app/working-with-office-files).
* **Agentic kanban boards:** Let humans and agents add cards, move work, and kick off tasks.
* **Issue triage boards:** Summarize top issues, recurring themes, and user pain points for a repository.
* **Markdown canvases:** Build a persistent markdown file for planning your day, prioritizing issues and pull requests, launching and monitoring agent sessions, and keeping related work in one editable surface.

## Discovering canvases

You can browse built-in and personal canvases alongside canvases available to install. Some canvas extensions are delivered through plugins. If a canvas requires a plugin that is not already available, install the plugin before you use the canvas in a session.

The {% data variables.product.github %} security extension provides a canvas for viewing and fixing {% data variables.product.prodname_code_scanning %} alerts alongside your session. See [AUTOTITLE](/copilot/how-tos/github-copilot-app/view-and-fix-security-alerts).

1. In the app sidebar, click **Customize**.
1. Click **Browse**.
1. In the dropdown next to the search field, select **Canvas**.
1. Browse or search for a canvas.
1. If the canvas requires a plugin, click **Install** and follow the prompts.
1. Next to the canvas, click **New session** to open it.

You can also click **Installed** to view your installed customizations.

## Creating a canvas

You can create a new canvas from within a session using the `/create-canvas` skill.

1. Open or start an agent session.
1. In the prompt box, type `/create-canvas`, then describe the workflow and capabilities that you want the canvas to support, including what people should be able to do and what the agent should be able to do.
   For example, you can ask the agent to:

   * `Create an agentic kanban canvas with actions to create, assign, and move cards.`
   * `Create a markdown canvas that combines my meetings with prioritized issues and pull requests, then lets me launch and track agent sessions from that canvas.`
1. You can choose whether the canvas should be shared with your team or kept personal:
   * **Repository scope:** `.github/extensions` for team-shared canvases committed to the repository.
   * **User scope:** `~/.copilot/extensions` for personal canvases on your machine.

The agent will build the canvas and open it in the right side panel once complete. After that, you can continue iterating by asking the agent to change the interface, shared state, and capabilities.

## How canvas extensions are structured

Canvas extensions that you create in the app or install directly live in their own directory under either `.github/extensions` (repository scope) or `~/.copilot/extensions` (user scope).

Although implementations can vary, a canvas extension commonly includes:

* A `package.json` file for extension metadata and dependencies.
* An extension entry file, such as `extension.mjs`, that defines the canvas behavior and capabilities.
* Optional JSON artifacts (for example, files under an `artifacts` directory) for persisted canvas data and state.

When a canvas opens in the app side panel, both people and agents interact with that same shared state through UI actions and agent-callable capabilities.

## Working in a canvas

Once a custom canvas is open, you can iterate quickly with the agent.

* Add or revise the capabilities of the canvas.
* Use canvas controls (such as buttons, cards, or filters) to update the surface directly.
* Ask the agent to call capabilities exposed by the canvas to update data or take actions.

## Further reading

* [AUTOTITLE](/copilot/how-tos/github-copilot-app/agent-sessions).
* [AUTOTITLE](/copilot/how-tos/github-copilot-app/customize-github-copilot-app).