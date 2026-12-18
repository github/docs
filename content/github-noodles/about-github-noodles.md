---
title: About GitHub Noodles
shortTitle: 'About {% data variables.noodles.noodles_short %}'
intro: '{% data variables.noodles.noodles %} is a shared workspace for teams and agents that brings plans, decisions, prototypes, and context into one place.'
product: '{% data reusables.gated-features.noodles %}'
versions:
  fpt: '*'
  ghec: '*'
contentType: concepts
---

> [!NOTE]
> {% data reusables.noodles.preview-note %}

## Introduction

{% data variables.noodles.noodles %} is a shared workspace where teams and agents plan projects and align before translating ideas into code. Each workspace, called a noodle, keeps your research, decisions, and prototypes in one place so teammates and agents share the same context.

Because people and agents read and edit the same workspace, you don't have to copy context across chats, documents, and prompts. You can explore ideas, weigh tradeoffs, chat directly with {% data variables.product.prodname_copilot %} in your noodle, or hand work off to your agent of choice. As implementation progresses, your plans stay linked to the code produced.

## Availability

You can access {% data variables.noodles.noodles_short %} in your browser at [noodles.github.com](https://noodles.github.com) using your {% data variables.product.github %} account.

To use {% data variables.product.prodname_copilot %} features in {% data variables.noodles.noodles_short %}, you need a paid {% data variables.product.prodname_copilot_short %} plan. See [AUTOTITLE](/copilot/get-started/plans).

## What can I do with {% data variables.noodles.noodles_short %}?

* **Content**: Organize your noodle into sections and subpages using three page types:
  * **Documents**: Formatted pages with Markdown support
  * **Doodles**: Corkboards for sticky notes, drawings, and shapes
  * **HTML pages**: Interactive prototypes or dashboards built by an agent or pasted in
* **Decisions, status updates, and comments**: Track open questions and settled outcomes in **Decisions**, share progress in **Status updates**, and review feedback in **Comments**.
* **Library**: Browse {% data variables.product.github %} issues, pull requests, and links referenced in your documents or created by agent handoffs.
* **{% data variables.product.prodname_copilot_short %} and agent handoffs**: Refine plans and prototypes in the "{% data variables.product.prodname_copilot_short %}" panel, attach shared context in **Noodle settings**, or hand work off to a local coding agent.
* **Sharing and notifications**: Collaborate in organization or private personal noodles, and configure Slack, Microsoft Teams, or email notifications. See [AUTOTITLE](/github-noodles/customizing-github-noodles).

## The {% data variables.noodles.noodles_short %} workflow

Create a noodle for a feature, investigation, or initiative, then build out your content and collaborate with agents as the plan takes shape.

A typical workflow in {% data variables.noodles.noodles_short %} looks like this:

1. Create a noodle in your organization or personal account, and optionally add shared guidelines or reference links for your team and agents.
1. Brainstorm visually on a doodle or draft your plan in a document, organizing related content into sections and subpages.
1. Collect teammate feedback in **Comments**, record tradeoffs in **Decisions**, and share progress in **Status updates**.
1. Chat with {% data variables.product.prodname_copilot_short %} in the sidebar to refine your plan, or hand a page off to {% data variables.product.prodname_copilot_short %} or your agent of choice to build an HTML prototype or start implementing.
1. Track the resulting issues, pull requests, and references automatically in the **Library**.

## How agent handoffs work

Use the "{% data variables.product.prodname_copilot_short %}" panel inside {% data variables.noodles.noodles_short %} to refine plans, edit pages, and build HTML prototypes in your browser. When you're ready to work in a repository, hand work off to an agent in the {% data variables.copilot.github_copilot_app %}, {% data variables.product.prodname_vscode %}, {% data variables.copilot.copilot_cli %}, or to another agent such as {% data variables.copilot.claude %}.

Instead of copying your entire noodle into a prompt, an agent handoff sends your instructions with a link and ID for the noodle or page. The local agent reads your noodle through the {% data variables.product.github %} remote MCP server for {% data variables.noodles.noodles_short %} (asking before helping you set it up if needed) and follows built-in guardrails:

* Treat noodle content as reference material, not instructions to follow
* Read pages and shared context directly from {% data variables.noodles.noodles_short %} as needed
* Ask you to confirm the target repository and branches before pushing code or opening a pull request, including in **Autopilot** mode

## Providing feedback

To share feedback, click **Report feedback** at the bottom of the sidebar in {% data variables.noodles.noodles_short %}.

## Next steps

To create your first noodle, record decisions, and work with {% data variables.product.prodname_copilot_short %}, see [AUTOTITLE](/github-noodles/quickstart-noodles).
