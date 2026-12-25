---
title: Administering Copilot CLI for your enterprise
shortTitle: Administer for enterprise
intro: 'Control the use of {% data variables.copilot.copilot_cli_short %} within your enterprise.'
versions:
  feature: copilot
permissions: Enterprise owners and AI managers
contentType: how-tos
allowTitleToDifferFromFilename: true
category:
  - Manage Copilot for a team # Copilot discovery page
  - Administer Copilot CLI # Copilot CLI bespoke landing page
docsTeamMetrics:
  - copilot-cli
  - ai-governance
---

{% data variables.copilot.copilot_cli_short %} brings agentic capabilities to developers' command line. When {% data variables.copilot.copilot_cli_short %} is enabled, developers can use it to ask {% data variables.product.prodname_copilot_short %} to work on tasks locally or delegate work to {% data variables.copilot.copilot_cloud_agent %}.

## Enabling or disabling {% data variables.copilot.copilot_cli_short %}

You can control the use of {% data variables.copilot.copilot_cli_short %} by configuring a policy.

{% data reusables.enterprise-accounts.access-enterprise %}
{% data reusables.enterprise-accounts.ai-controls-tab %}
{% data reusables.enterprise-accounts.copilot-features-and-clients %}
1. In the "Clients" section, for {% data variables.copilot.copilot_cli_short %}, select your preferred policy.

> [!NOTE]
> Disabling {% data variables.copilot.copilot_cli_short %} does not disable the {% data variables.copilot.github_copilot_app %}. The app is governed by its own policy. For more information, see [AUTOTITLE](/copilot/concepts/copilot-surfaces/github-copilot-app).

## How do other AI controls affect {% data variables.copilot.copilot_cli_short %}?

Not all enterprise-level AI controls and policies apply to {% data variables.copilot.copilot_cli_short %}. The following controls **apply**:

### {% data variables.copilot.copilot_cli_short %} enablement

You can enable or disable {% data variables.copilot.copilot_cli_short %} at the enterprise or organization level.

### Model selection

Users can only access AI models that are enabled at the enterprise level. When you enable or disable models in your enterprise settings, those changes are reflected in {% data variables.copilot.copilot_cli_short %}. Users can view which models are available to them using the `/model` command.

Enterprise and organization owners can provide keys for custom models. Users can select these like any other model: with the {% data variables.copilot.copilot_cli_short %} model selector, the `--model` flag, or environment variables. See [AUTOTITLE](/copilot/how-tos/administer-copilot/manage-for-enterprise/enable-custom-models).

Separately, users can also provide their own LLM keys locally. This is not controlled by enterprise policies. See [AUTOTITLE](/copilot/how-tos/copilot-cli/customize-copilot/add-llm-models).

### Custom agents

Enterprise-configured custom agents are available to use with {% data variables.copilot.copilot_cli_short %}.

### Content exclusion

Content exclusion policies configured at the enterprise, organization, and repository levels apply to {% data variables.copilot.copilot_cli_short %}. Before {% data variables.product.prodname_copilot_short %}'s file tools read a file, the CLI checks the file against the exclusion rules it has available. If the CLI cannot fetch the latest rules, some file reads can proceed based on cached rules, or without exclusions if no rules are available.

Even with the latest rules, these checks do not screen every file that can reach {% data variables.product.prodname_copilot_short %}'s context. {% data reusables.copilot.content-exclusion-agent-limitations %} For more information, see [AUTOTITLE](/copilot/concepts/context/content-exclusion).

### MCP server policies

Enterprise and organization MCP policies apply to {% data variables.copilot.copilot_cli_short %}. If the **MCP servers in {% data variables.product.prodname_copilot_short %}** policy is disabled, {% data variables.copilot.copilot_cli_short %} can't use any MCP servers, including the built-in {% data variables.product.github %} MCP server. You can configure an MCP registry URL so developers can discover approved servers, and set an allowlist policy to restrict which MCP servers can run. For more information, see [AUTOTITLE](/copilot/how-tos/administer-copilot/manage-mcp-usage/restrict-based-on-registry).

### {% data variables.copilot.copilot_cloud_agent %} enablement

Both the {% data variables.copilot.copilot_cli_short %} policy and the {% data variables.copilot.copilot_cloud_agent %} policy must be enabled for users to be able to use the `/delegate` command in {% data variables.copilot.copilot_cli_short %}.

### Audit logging

Updates to enterprise policies that affect {% data variables.copilot.copilot_cli_short %} are recorded as events in the enterprise audit log.

### Seat assignment

Users must have an assigned {% data variables.product.prodname_copilot %} seat to access {% data variables.copilot.copilot_cli_short %}.

### Controls that do not apply

Policies configured for specific IDEs or editor extensions do not apply to {% data variables.copilot.copilot_cli_short %}. This includes the `vscode` block in enterprise-managed settings. For supported managed settings, see [AUTOTITLE](/copilot/reference/enterprise-administrators/enterprise-managed-settings#client-support-by-key).

## Applying guardrails so teams follow organizational policies

You can apply guardrails to keep developers' use within organizational policies. First, work with platform and security teams to decide which {% data variables.copilot.copilot_cli_short %} actions need review, ultimately agreeing on what usage information to log. Prefer collecting only the minimum data needed (for example, metadata rather than full prompt contents), and redact or mask secrets and personal data before writing any logs. If teams configure repository-scoped hooks to log prompts and tool use, ensure log access is restricted to authorized personnel. Also follow your organization's retention and deletion requirements for these logs, so sensitive data is not stored longer than necessary. These hooks can also block selected command patterns. See [AUTOTITLE](/copilot/tutorials/copilot-cli-hooks).

## Why can't my developers access {% data variables.copilot.copilot_cli_short %}?

If you expect a user to have access to {% data variables.copilot.copilot_cli_short %} and they don't:

1. Ensure the user has a valid {% data variables.product.prodname_copilot %} seat assignment from an organization in your enterprise.
1. Verify the **enterprise-level policy.** If you set the policy to "Enabled everywhere" or "Disabled everywhere," this overrides all organization-level settings.
1. If the enterprise policy is set to "Let organizations decide," check the organizations where the user receives their {% data variables.product.prodname_copilot %} license. {% data variables.copilot.copilot_cli_short %} must be enabled in **at least one** of the organizations granting them a {% data variables.product.prodname_copilot %} license.

One way to ensure consistent access across all organizations is to set the policy to **Enabled everywhere** at the enterprise level.

## Further reading

* [AUTOTITLE](/copilot/how-tos/copilot-cli/cli-best-practices)
