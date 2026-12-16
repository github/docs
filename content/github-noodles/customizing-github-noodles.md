---
title: Customizing GitHub Noodles
shortTitle: 'Customize {% data variables.noodles.noodles_short %}'
intro: 'Configure shared context for agents, select a theme, and set up notifications in {% data variables.noodles.noodles %}.'
product: '{% data reusables.gated-features.noodles %}'
versions:
  fpt: '*'
  ghec: '*'
contentType: how-tos
---

> [!NOTE]
> {% data reusables.noodles.preview-note %}

You can customize {% data variables.noodles.noodles %} at [noodles.github.com](https://noodles.github.com) in two places:

* **Noodle settings**: Attach shared agent context for a specific noodle.
* **App settings**: Configure your personal theme, typography, HTML page previews, and notifications.

## Adding shared context to a noodle

You can attach shared context to a noodle so {% data variables.product.prodname_copilot %} or another agent automatically uses it when responding to prompts or picking up work in the noodle.

1. In the sidebar, select {% octicon "kebab-horizontal" aria-label="Noodle options" %} next to the noodle's name, then click **Noodle settings**.
1. Click the **Context** tab.
1. Click **Add** and select the type of context to attach:
   * **Instructions & rules**: Guidance and conventions the agent follows when working in this noodle
   * **Skills**: Reusable instructions for common tasks relevant to the noodle
   * **MCP servers**: External Model Context Protocol (MCP) tools and data sources the agent can connect to
   * **References**: Supporting files or reference materials
   * **Links**: Web links to relevant background or documentation
   * **Recommended plugins**: Add-ons that give agents extra capabilities for this project
1. Type the details for the context item and save your changes.

For example, for a noodle planning a new API endpoint, you might attach:

* **Instructions & rules**: Require REST responses to follow your team's error schema and pagination conventions
* **Links**: Your existing OpenAPI specification and architecture decision records
* **MCP servers**: Your issue tracker or observability tool so agents can check related bugs and metrics

For help choosing between instructions, skills, MCP servers, and plugins, see [AUTOTITLE](/copilot/concepts/customizations/comparing-customizations).

## Customizing your theme

For quick theme changes, click your profile name in the lower-left corner of the sidebar, hover over **Theme**, and select **System**, **Light**, **Dark**, or **Randomize**.

For color variants and the full palette picker:

1. In the lower-left corner of the sidebar, click your profile name, then click **App settings** (or hover over **Theme** and click **Open theme settings**).
1. Under "Mode", select **System**, **Light**, or **Dark**, and optionally select a color variant from the dropdown menu.
1. Under "Palettes", select a palette from "Recent" or "Staff picks", or use the search field to filter palettes.

You can also use the randomize or reset buttons next to the search field to try a random palette or return to the default.

## Customizing typography and HTML page previews

Open **App settings** from your profile menu in the lower-left corner of the sidebar:

* To change the font style for documents and section titles in your browser, click **Typography** and select **Sans-serif (default)** or **Hybrid**.
* To open HTML pages in preview mode instead of viewing their source code, click **Pages** and turn on **Show preview by default**.

## Configuring notifications

Receive noodle updates as direct messages from the {% data variables.product.github %} app in Slack or Microsoft Teams, or get an email when someone mentions you. To manage these settings, click your profile name in the lower-left corner of the sidebar, click **App settings**, then click **Notifications**.

### Connecting Slack

Before you connect Slack, make sure the {% data variables.product.github %} app is installed in your workspace. See [AUTOTITLE](/integrations/how-tos/slack/integrate-github-with-slack).

1. In **Notifications**, under "Integrations", next to "Slack integration", click **Connect**.
1. Sign in to Slack and select your workspace to confirm your account.
1. Under "Notify me about", select which events you want to receive.

### Connecting Microsoft Teams

Before you connect Microsoft Teams, add the {% data variables.product.github %} app in Microsoft Teams and sign in from a personal chat with the app. See [AUTOTITLE](/integrations/how-tos/teams/integrate-github-with-teams).

1. In **Notifications**, under "Integrations", next to "Microsoft Teams integration", click **Connect** and follow the prompts to confirm your account. If setup prompts don't appear, send `noodles on` in your personal chat with the {% data variables.product.github %} app in Microsoft Teams.
1. Under "Notify me about", select which events you want to receive.

### Managing email notifications

To receive mention emails, first make sure email delivery is enabled in your {% data variables.product.github %} notification settings. For more information, see [AUTOTITLE](/subscriptions-and-notifications/get-started/configuring-notifications).

Then, in **Notifications**, under "Emails", turn **Mentions** on or off to control mention emails.
