---
title: Configuring plugins for organization teams
shortTitle: Configure organization team plugins
allowTitleToDifferFromFilename: true
intro: Choose plugins that direct members of an organization team can use without repeating setup.
permissions: Organization team maintainers and organization owners
versions:
  feature: copilot
category:
  - Configure Copilot
contentType: how-tos
---

Organization team customizations enable plugins by default for direct members in {% data variables.product.prodname_vscode %}, {% data variables.copilot.copilot_cli %}, and the {% data variables.copilot.github_copilot_app %}. For example, a team can select a plugin with its coding conventions and tools so members do not have to install it themselves.

## Before you begin

Customizations for organization teams are available for {% data variables.copilot.copilot_business_short %} and {% data variables.copilot.copilot_enterprise_short %}.

You must be an organization team maintainer or organization owner to choose plugins. Only direct members receive team defaults. Members of child teams do not inherit them.

Members must be signed in to {% data variables.product.github %} and use a release of {% data variables.product.prodname_vscode %}, {% data variables.copilot.copilot_cli_short %}, or the {% data variables.copilot.github_copilot_app %} that supports organization team customizations.

Enterprise and organization policies still apply. Managed settings can require or block plugins and restrict marketplace sources. A team cannot unblock a plugin or allow a marketplace that managed policy disallows. Members can turn off team defaults, but cannot override required or blocked plugins.

Repository defaults are a separate way to share configuration for a project. For the same plugin, repository defaults take precedence over organization team defaults. They use `.github/copilot/settings.json` and support local overrides in supported clients. See [AUTOTITLE](/copilot/reference/copilot-cli-reference/cli-config-dir-reference#repository-settings-githubcopilotsettingsjson).

## Open organization team customizations

1. On {% data variables.product.github %}, open your organization.
1. Click **Teams**, then select the team you want to customize.
1. Click **Customize Copilot**.

Organization owners can manage a team's plugins from this tab too. Other organization members who can view the team can open the tab to see who manages its plugins.

The page shows the number of direct members included. The **Customizations** tab lists the plugins selected for the team. The **Marketplaces** tab lists the sources you can browse.

## Add plugins for direct members

1. On the **Customize Copilot** page, click **{% octicon "search" aria-hidden="true" aria-label="Search" %} Browse plugins**.
1. Search for the plugin you want to add.
1. Click **Add to team**. To add several plugins, select their checkboxes, then click **Add selected**.

The **Customizations** tab shows "Enabled by team" next to the plugin. This is a default, not a requirement.

Clients apply team assignments during session preparation. A change on the team page does not mean the plugin is immediately active in an existing session.

## Add a marketplace

Adding a marketplace makes its plugins available to browse in supported clients and to choose for the team. It does not enable all of its plugins for members.

Members need read access on {% data variables.product.github %} to the marketplace repository, as does anyone who sets up the marketplace or its plugins. For a private marketplace, host it in your organization and grant members read access to the repository, directly or through a team. Organization membership alone does not guarantee repository access.

### Add an existing marketplace

1. On the **Customize Copilot** page, click **{% octicon "plus" aria-label="Plus button" %} Add marketplace**.
1. Click **Add an existing marketplace**.
1. Search for the {% data variables.product.github %} repository that contains the marketplace's `marketplace.json` file.
1. In the matching result, click **Add marketplace**.
1. Click **Browse plugins** to choose plugins from that marketplace.

A repository labeled "No plugin marketplace" does not provide a marketplace you can add. On the **Marketplaces** tab, "Built into Copilot" identifies a built-in source, and "Added by team" identifies a source added for the team.

Plugin identifiers use `PLUGIN-NAME@MARKETPLACE-NAME`. The marketplace name comes from `marketplace.json`, not the repository name. Keep that name stable so assignments and member preferences continue to refer to the same plugin. For marketplace authoring guidance, see [AUTOTITLE](/copilot/how-tos/copilot-on-github/customize-copilot/create-and-share-plugin-marketplaces).

### Create a new marketplace

1. On the **Customize Copilot** page, click **{% octicon "plus" aria-label="Plus button" %} Add marketplace**.
1. Click **Create a new marketplace** to start from the [plugin marketplace starter template](https://github.com/github/plugin-marketplace-starter).
1. Follow the prompts to create a repository, then follow the template's README to configure your marketplace.
1. Return to the **Customize Copilot** page and add your repository. See [Add an existing marketplace](#add-an-existing-marketplace).

## Remove a team plugin or marketplace

To stop assigning a plugin to the team's direct members:

1. On the **Customize Copilot** page, open the **Customizations** tab.
1. Find the plugin, then click **Manage**.
1. Click **Remove from team**.

Marketplaces labeled "Built into Copilot" cannot be removed from the team. To disable these built-in sources, an enterprise owner must configure `strictKnownMarketplaces` in managed settings. See [AUTOTITLE](/copilot/reference/enterprise-administrators/enterprise-managed-settings#strictknownmarketplaces).

To remove a marketplace from the team:

1. Remove any plugins you no longer want to assign from the **Customizations** tab.
1. Open the **Marketplaces** tab.
1. Find the marketplace added by the team, then click **{% octicon "kebab-horizontal" aria-hidden="true" aria-label="kebab-horizontal" %}**.
1. Click **Remove marketplace**.
1. Confirm the removal when prompted.

These steps change the team's configuration. Members can also turn off individual team plugins in their client without changing the team's configuration.

## Understand plugins enabled for you

If you are a direct member of a team, a plugin can be installed and enabled because a team maintainer or organization owner selected it. You do not need to install it yourself.

You can turn the plugin off in your client unless managed settings require it. Your choice is saved in that client's settings and does not change the team's configuration. Removing the plugin from the team and adding it again does not reset your choice.

A marketplace supplied only by your team cannot currently be removed locally. You can still disable or uninstall its individual plugins unless managed policy requires them.

For client-specific instructions, see [AUTOTITLE](/copilot/how-tos/copilot-in-your-ide/customize-copilot/extend-copilot-with-tools-and-context/using-plugins), [AUTOTITLE](/copilot/how-tos/copilot-cli/customize-copilot/plugins-finding-installing), and [AUTOTITLE](/copilot/how-tos/github-copilot-app/customize-github-copilot-app#manage-installed-plugins).

## Troubleshooting organization team plugins

If a plugin has not appeared:

* Check that you are a direct member of the team, not only a member of a child team.
* Check that you can access the marketplace repository on {% data variables.product.github %}. Ask the marketplace owner to verify your organization membership and grant you read access to the repository, directly or through a team. Organization membership alone does not guarantee repository access.
* Check that managed policy allows the marketplace and does not block the plugin.
* Check whether you previously disabled or uninstalled the plugin in your client.
* Update your client to a version that supports organization team customizations, then start a new chat session.

If `strictKnownMarketplaces` excludes the team's marketplace, it blocks new installations from that source. It does not uninstall plugins that members already have. A separate managed setting can still require a plugin to be disabled.

For enterprise policy controls, see [AUTOTITLE](/copilot/how-tos/administer-copilot/manage-for-enterprise/use-managed-settings/manage-plugin-marketplaces-and-plugins).
