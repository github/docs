---
title: Quickstart for GitHub Noodles
shortTitle: Quickstart
allowTitleToDifferFromFilename: true
intro: 'Go from a rough idea to a shared plan, recorded decisions, and an agent handoff in {% data variables.noodles.noodles %}.'
product: '{% data reusables.gated-features.noodles %}'
versions:
  fpt: '*'
  ghec: '*'
contentType: get-started
---

> [!NOTE]
> {% data reusables.noodles.preview-note %}

## Prerequisites

* You have access to the {% data variables.noodles.noodles %} {% data variables.release-phases.technical_preview %}.
* To use {% data variables.product.prodname_copilot %} features in {% data variables.noodles.noodles_short %}, you need a paid {% data variables.product.prodname_copilot_short %} plan. See [AUTOTITLE](/copilot/get-started/plans).

## Creating your first noodle

1. Go to [noodles.github.com](https://noodles.github.com) and sign in with your {% data variables.product.github %} account.
1. Click **+ New noodle**.
1. Under "Create in", select whether to create the noodle in an organization or in your personal account.
1. Rename the noodle to describe your project or idea, then start writing on the home page. Type `/` to add headings, lists, tables, and other elements.

## Adding content and organizing your noodle

Keep research, brainstorms, and prototypes alongside your plan. In the sidebar, click **+ New** to add what you need:

* **Document**: Write plans, requirements, research, or notes (with Markdown support).
* **Doodle**: Open a visual corkboard to post sticky notes, draw, insert shapes, and brainstorm freely.
* **HTML**: Describe an interactive prototype, dashboard, or project overview (or select a suggestion under "Try an idea") and click **Start session** to have {% data variables.product.prodname_copilot_short %} build it from your noodle's context, or click **Paste it instead** to add HTML directly.
* **New section**: Group related pages by theme or phase, optionally with a status and target date.

To organize pages as your noodle grows, drag pages in the sidebar to reorder or nest them, or select {% octicon "kebab-horizontal" aria-label="Page options" %} next to any page and click **Star**, **Rename**, **Move…**, or **Delete page**. Starred pages appear in a private "Starred" section at the top of your sidebar for quick access.

> [!TIP]
> For a full reference of keyboard shortcuts inside {% data variables.noodles.noodles_short %}, click your profile name in the lower-left corner of the sidebar, then click **Keyboard shortcuts**.

## Recording a decision

Capture open questions and settled outcomes alongside the context behind them:

1. In the sidebar, click **Decisions**, then click **New decision**.
1. Select **Needs a decision** for an open question, or **Record a decision** for a settled outcome.
1. Type a title and details, set an **Owner** and optional **Deadline**, and click **Add update** as discussion progresses.

## Tracking linked work, comments, and status updates

Keep issues, references, feedback, and progress connected to your noodle:

* **Create a {% data variables.product.github %} issue from text**: Highlight text in a document and click **Create issue** in the floating toolbar to open a new issue and insert a link to it automatically.
* **Track linked work**: Reference {% data variables.product.github %} issues, pull requests, or web pages in your documents, or let agent handoffs link the issues and pull requests they create. Click {% octicon "book" aria-label="Library" %} in the upper-right corner to open the **Library**, which automatically gathers them under **All**, **Issues**, **PRs**, and **Links**.
* **Review comments**: In the upper-right corner of a document, click {% octicon "comment-discussion" aria-label="Comments" %} to view and filter comments from other contributors.
* **Post a status update**: In the sidebar, click **Status updates** to share a status along with what's done, what's next, and any risks.

## Working with {% data variables.product.prodname_copilot_short %} in your noodle

You can interact with {% data variables.product.prodname_copilot_short %} directly inside your noodle without leaving the workspace. {% data variables.product.prodname_copilot_short %} automatically sees the page you're on, any text you highlight, and any shared context configured under **Context** in **Noodle settings**.

1. In the top bar of the sidebar, click {% octicon "copilot" aria-label="Open Copilot chat" %} to open the "{% data variables.product.prodname_copilot_short %}" panel.
1. Optionally, highlight text on the current page to attach it as context.
1. Type a question or request in the prompt box and send it. Before sending, you can attach files or images, or select a mode:
   * **Interactive**: Work with {% data variables.product.prodname_copilot_short %} step by step.
   * **Autopilot**: Delegate the task to {% data variables.product.prodname_copilot_short %} for end-to-end execution.

   For example:

   ```copilot copy
   Review this spec for missing edge cases and suggest open questions to add to Decisions.
   ```

1. To start a fresh conversation or return to a recent one in the same noodle, click the **{% data variables.product.prodname_copilot_short %}** dropdown at the top of the panel and select **New task** or a previous task.

## Handing work off to a local agent

When you're ready to move from planning into code in a repository, hand work off to an agent in the {% data variables.copilot.github_copilot_app %}, {% data variables.product.prodname_vscode %}, or {% data variables.copilot.copilot_cli %}, or to another agent such as {% data variables.copilot.claude %}. The agent reads your noodle, including any shared context configured under **Context** in **Noodle settings**, through the {% data variables.product.github %} remote Model Context Protocol (MCP) server for {% data variables.noodles.noodles_short %}.

1. Start a handoff from your noodle:
   * **Entire noodle**: At the bottom of the sidebar, select **Hand off to a local agent** (skips custom instructions).
   * **Single page**: In the sidebar, select {% octicon "kebab-horizontal" aria-label="Page options" %} next to a page, then click **Start a session**.
   * **Selected text**: In a document, highlight text and click **Hand off to agent**.
1. If prompted, type instructions describing what you want the agent to do. For example:

   ```copilot copy
   Read this plan and the recorded decisions, identify any
   unresolved edge cases, and draft an implementation checklist.
   ```

1. Choose where to open the handoff, or click **Copy agent handoff** to paste the prompt into another tool.

If your tool isn't connected to {% data variables.noodles.noodles_short %} yet, the handoff prompt tells the agent to ask before helping you set up the remote MCP server.

## Sharing a noodle

To invite collaborators or manage access to your noodle:

1. In the upper-right corner of a page, click **{% octicon "share" aria-hidden="true" %} Share**.
1. Under "Invite collaborators", search for {% data variables.product.github %} users, select their access level if role options are shown, and click **Invite**.
1. To update or remove someone's access later, manage their role under "Manage access". On organization noodles, under "Organization access", you can also select the dropdown menu next to "Base role" to control whether all organization members can view or edit the noodle.
1. Click **{% octicon "copy" aria-hidden="true" %} Copy link** to share a direct link to the noodle.

## Managing and deleting a noodle

> [!WARNING]
> Deleting a noodle permanently removes the noodle and all of its pages. You can't undo this action.

To rename or delete a noodle:

1. In the sidebar, select {% octicon "kebab-horizontal" aria-label="Noodle options" %} next to the noodle's name, then click **Noodle settings**.
1. On the **General** tab:
   * To rename the noodle, edit **Noodle name**.
   * To permanently delete the noodle and all of its pages, next to "Delete this noodle", click **Delete** and confirm the deletion.

## Next steps

To attach shared context for {% data variables.product.prodname_copilot_short %} and other agents, customize your theme, and configure Slack, Microsoft Teams, or email notifications, see [AUTOTITLE](/github-noodles/customizing-github-noodles).
