---
title: What changed with Copilot in the cloud
shortTitle: 'Changes to {% data variables.copilot.copilot_in_the_cloud_short %}'
allowTitleToDifferFromFilename: true
intro: 'The October 28, 2026, update brought web and mobile conversations and delegated work under one {% data variables.copilot.copilot_in_the_cloud_short %} policy, changing how repository access and cloud sessions are governed.'
product: 'Available for all {% data variables.product.prodname_copilot_short %} plans.'
versions:
  feature: copilot
contentType: get-started
category:
  - Manage Copilot for a team
---

<!-- expires 2027-05-30 -->
<!-- At retirement, redirect this article to /copilot/concepts/copilot-surfaces/copilot-on-github. -->

{% data variables.copilot.copilot_in_the_cloud_short %} brings conversations and delegated work together in a single experience on {% data variables.product.prodname_dotcom_the_website %} and {% data variables.product.prodname_mobile %}. Developers can ask questions about a repository and request changes in the same conversation. The October 28, 2026, update brought these activities under one policy so your enterprise can enable and govern them together. See the [launch announcement in the {% data variables.product.github %} Changelog](https://blog.github.com/changelog/2026-10-28-work-from-anywhere-with-a-new-connected-copilot-cloud-experience/).

Cloud sandboxes provide isolated, {% data variables.product.github %}-managed environments for this work, rather than using developers' machines. Developers can run sessions in parallel, continue them across clients, and leave work running when they disconnect.

Enterprise managed settings give you central control over agent autonomy and third-party data access in cloud sandboxes. Firewall settings provide separate controls for outbound network access.

Cloud sessions are scoped to one organization or a user's personal repositories by default, with repository permissions governing access. Where an organization requires single sign-on (SSO), users must authenticate with SSO to access associated session data. The audit log records agent actions and identifies who initiated them.

Model usage draws on your {% data variables.product.prodname_copilot_short %} plan's {% data variables.product.prodname_ai_credits_short %}, while sandbox compute uses the account's included compute allowance. Separate budgets let you limit additional spending on model usage and sandboxes.

## What changed for administrators?

* **One policy controls access, with a separate mobile control.** The **{% data variables.copilot.copilot_in_the_cloud_short %}** policy covers web and mobile conversations and delegated work. You can enable it for all or selected organizations. Its **{% data variables.product.prodname_copilot_short %} in {% data variables.product.prodname_mobile %}** child policy lets you turn off mobile access without affecting other surfaces.

* **Repository access controls both activities.** The organization's existing repository selection now determines which repositories people can chat about as well as delegate work in. See [How your existing settings were migrated](#how-your-existing-settings-were-migrated).

* **Cloud sessions have different environments and costs.** Supported enterprise managed settings now also apply to cloud sessions, depending on where a session runs. Cloud sandboxes are the default when developers can choose an environment. Billing for cloud sandbox use began on November 23, 2026, and is separate from model usage. See [Where sessions run](#where-sessions-run).

## How your existing settings were migrated

{% data reusables.copilot.copilot-in-the-cloud-policy-migration %}

### If you can no longer chat with {% data variables.product.prodname_copilot_short %} about a repository

If the cloud policy is enabled but people can't chat about a repository, ask an organization owner to check **Repository access** under **{% data variables.product.prodname_copilot_short %}** > **Cloud** in the organization's settings. To restore access to one repository, include it in **Selected repositories**. You don't need to enable every repository or change the enterprise policy. See [Configuring repository access](/copilot/how-tos/administer-copilot/manage-for-organization/manage-copilot-in-the-cloud#disabling-the-cloud-agent-in-your-repositories).

### If you want to turn off {% data variables.product.prodname_copilot_short %} in {% data variables.product.prodname_mobile %}

{% data reusables.copilot.copilot-in-github-mobile-policy %}

Enterprise owners can set the mobile policy under **{% data variables.copilot.copilot_in_the_cloud_short %}** in the enterprise's **AI controls** tab. See [AUTOTITLE](/copilot/how-tos/administer-copilot/manage-for-enterprise/manage-agents/manage-copilot-in-the-cloud#managing-the-copilot-in-the-cloud-policy). If the enterprise lets organizations decide, organization owners can set it in the organization's {% data variables.product.prodname_copilot_short %} policies. See [AUTOTITLE](/copilot/how-tos/administer-copilot/manage-for-organization/manage-copilot-in-the-cloud#enabling-copilot-in-the-cloud-for-your-members).

## What developers can do in a cloud session

A cloud sandbox is an isolated environment that {% data variables.product.github %} hosts. For example, a developer can start a cloud session with `copilot --cloud` in {% data variables.copilot.copilot_cli_short %}, disconnect, then review the proposed changes in the same session on {% data variables.product.prodname_mobile %} or {% data variables.product.prodname_dotcom_the_website %}. Work continues in the sandbox, not on the developer's machine. Developers can run several such sessions in parallel.

Developers can also use {% data variables.copilot.copilot_automations %} to start sessions on a schedule or in response to a repository event. For example, an automation can ask {% data variables.product.prodname_copilot_short %} to investigate a bug when someone opens an issue.

### Where sessions run

* **Cloud sandbox by default:** Cloud sessions started from a conversation on {% data variables.product.prodname_dotcom_the_website %}, {% data variables.product.prodname_mobile %}, the {% data variables.copilot.github_copilot_app_short %}, {% data variables.product.prodname_vscode_shortname %}, Slack, or Microsoft Teams. {% data variables.copilot.copilot_cli_short %} runs locally by default unless the developer starts a cloud session.
* **Developer's choice:** For repository tasks started on the web or mobile, the environment picker shows the available options. Where both **Cloud** and **Actions** are available, **Cloud** is the default. Choose **Actions** for tasks that need repository setup steps or self-hosted runners.
* **{% data variables.product.prodname_actions %} only:** Assigning an issue to {% data variables.product.prodname_copilot_short %} or mentioning `@copilot` in a pull request runs the session on {% data variables.product.prodname_actions %}.

Use the **sandbox** or **{% data variables.product.prodname_actions %}** column in the policy reference for the environment where the work runs, not the client where the developer typed the prompt. See [AUTOTITLE](/copilot/reference/supported-surfaces-for-policies). For environment choices and customization options, see [Customizing a cloud sandbox session](/copilot/concepts/security-governance-and-network-settings/about-cloud-sandboxes#customizing-a-cloud-sandbox-session).

## Controls for security and governance

The **{% data variables.copilot.copilot_in_the_cloud_short %}** policy controls access to the cloud experience as a whole. Its **{% data variables.product.prodname_copilot_short %} in {% data variables.product.prodname_mobile %}** child policy controls access in the mobile app. You can restrict {% data variables.product.prodname_copilot_short %}'s access to repositories, and its use of tools and integrations, without disabling the feature. You cannot separately disable other features and surfaces, such as chatting and delegated work, or {% data variables.product.prodname_actions %} sessions and cloud sandboxes.

The defaults below are not a record of how your settings migrated. If a feature policy is unconfigured, your **Default policy for new features and clients** can determine its effective setting. See [Default availability of features](/copilot/concepts/enterprise/default-availability#default-availability-of-features).

Choose controls based on what you need to restrict or monitor:

* **Feature access**: Use the **{% data variables.copilot.copilot_in_the_cloud_short %}** policy to control access for your enterprise, or let organizations decide. The feature is enabled for eligible members unless restricted by policy. See [Review your cloud policy](#review-your-cloud-policy).

* **Mobile access**: Use the **{% data variables.product.prodname_copilot_short %} in {% data variables.product.prodname_mobile %}** child policy to turn off {% data variables.product.prodname_copilot_short %} in the mobile app while keeping other cloud access available. The policy starts enabled and doesn't restore choices from the former mobile policy. See [Turn off {% data variables.product.prodname_copilot_short %} in {% data variables.product.prodname_mobile %}](#if-you-want-to-turn-off-copilot-in-github-mobile).

* **Repository access**: Organization owners use **Repository access** to choose which repositories allow chatting and delegated work. All repositories are included by default unless a selection is in place. See [Restore repository access](#if-you-can-no-longer-chat-with-copilot-about-a-repository).

* **Tool approvals**: Interactive cloud sandbox sessions use {% data variables.copilot.assisted_permissions %} by default. These can approve eligible requests to run commands, access files, or fetch URLs, and prompt users for requests that still need approval. See [AUTOTITLE](/copilot/concepts/customizations/allowing-safe-commands).

  Users can switch to allow-all unless your enterprise blocks it. To prevent blanket approval, set `permissions.disableBypassPermissionsMode` to `"disable"` in your enterprise managed settings. For rules governing specific operations, see [Tool permissions](/copilot/reference/enterprise-administrators/enterprise-managed-settings#permissions).

* **External tools and data**: Model Context Protocol (MCP) servers let {% data variables.product.prodname_copilot_short %} use tools and data outside a repository. The **MCP servers in {% data variables.product.prodname_copilot_short %}** policy controls third-party MCP access for an enterprise or organization. This access is off by default. See [MCP policy settings](/copilot/how-tos/administer-copilot/manage-for-enterprise/manage-enterprise-policies#defining-policies-for-your-enterprise).

  Users can add personal servers and {% data variables.product.github %}-verified servers (connectors). Installing a connector does not authorize its use: it can run in a sandbox session only if your policies allow it. See [github.com/copilot/customize](https://github.com/copilot/customize).

* **MCP server restrictions**: Use `allowedMcpServers` and `deniedMcpServers` in enterprise managed settings to restrict which third-party servers can run in cloud sandboxes. You can match by server name, URL, or command. See [Configuring an allowlist](/copilot/how-tos/administer-copilot/manage-mcp-usage/configure-enterprise-allowlist#defining-an-allowlist-or-denylist).

  Without an allowlist, servers permitted by policy can run unless denied. A deny rule takes precedence over an allow rule. The lists cover user and repository settings, not built-in servers or servers defined in repository custom agent profiles.

* **Outbound network access**: Cloud sandboxes use the agent firewall, with the **Recommended allowlist** enabled by default. Organization owners can configure rules and allow repository administrators to add their own. The firewall covers specific processes, not all network traffic. See [Firewall settings and limitations](/copilot/how-tos/copilot-on-github/customize-copilot/customize-the-firewall#limitations).

* **{% data variables.copilot.copilot_automations_cap %}**: Organization owners can use **Allow automations** to control whether work starts automatically in their private and internal repositories. {% data variables.copilot.copilot_automations_cap %} are allowed by default where {% data variables.copilot.copilot_in_the_cloud_short %} is available. See [Controlling automations](/copilot/how-tos/administer-copilot/manage-for-organization/manage-copilot-in-the-cloud#controlling-automations-in-your-repositories).

* **Third-party agents**: Enterprise owners enable individual agents and **{% data variables.copilot.agent_apps_caps %}**, then organization owners choose which to allow. An app must also be installed with its agent features enabled. See [Enabling agents and apps](/copilot/how-tos/administer-copilot/manage-for-enterprise/manage-agents/manage-copilot-in-the-cloud#enabling-agent-apps-and-third-party-agents).

* **Access to repository data**: Repository permissions and organization single sign-on (SSO) requirements govern access. Chat sessions are scoped to one organization or the user's personal repositories by default. See [Session data and access](#session-data-and-access).

* **Audit visibility**: Use the `actor:Copilot` filter in the enterprise audit log to inspect agent actions and identify who initiated them. The log retains these events for 180 days. See [Review agent activity](#review-agent-activity).

* **Spending limits**: Set separate budgets for {% data variables.product.prodname_ai_credits_short %} and cloud sandboxes. An {% data variables.product.prodname_ai_credits_short %} budget does not cap sandbox charges. See [Set spending limits](#set-spending-limits).

Server-managed settings apply to people who receive their seat from your enterprise or its organizations. For exceptions, you can mark a supported setting as overridable for an **enterprise team**, which can include people from different organizations. This is not an organization-level exception. See [AUTOTITLE](/copilot/how-tos/administer-copilot/manage-for-enterprise/use-managed-settings/override-settings-for-teams).

Cloud sandboxes support the MCP server lists but not plugins. {% data variables.product.prodname_actions %} sessions support plugins but do not enforce these managed server lists or the sandbox tool approval settings. See [Client support by key](/copilot/reference/enterprise-administrators/enterprise-managed-settings#client-support-by-key).

## Data privacy and handling

Consider how session data is used, where it is processed, and which files AI tools can access:

* **Model training**: {% data variables.product.github %} does not use {% data variables.copilot.copilot_business_short %} or {% data variables.copilot.copilot_enterprise_short %} prompts, code, or outputs to train AI models. Data from individual plans may be used for training, depending on the user's settings. See [AUTOTITLE](/copilot/reference/ai-models/model-hosting).

* **Hosting and data residency**: Cloud sandbox sessions and snapshots use {% data variables.product.github %}-hosted infrastructure. Model inference, the processing that generates a response, can use external providers. See [AUTOTITLE](/copilot/concepts/security-governance-and-network-settings/about-cloud-sandboxes).

  If your enterprise uses {% data variables.enterprise.data_residency %}, you can enable a policy to keep {% data variables.product.prodname_copilot_short %} inference and associated logs within your enterprise's designated United States or European Union region. For supported models, client requirements, and pricing changes, see [AUTOTITLE](/enterprise-cloud@latest/admin/data-residency/github-copilot-with-data-residency).

* **Content exclusions**: Content exclusions apply to cloud sessions, but are not a filesystem security boundary. Third-party MCP servers or clients are not guaranteed to honor them. Use permissions and other access controls alongside exclusions. See [AUTOTITLE](/copilot/concepts/security-governance-and-network-settings/content-exclusion).

### Session data and access

By default, a chat session is scoped to one organization's repositories or to the user's personal repositories. If an organization requires SSO, the user must authenticate with SSO to access session data associated with its repositories. Without write access to a repository, the user's session is read-only for that repository.

Cloud sandbox sessions are unshared by default. In contrast, session logs for work on {% data variables.product.prodname_actions %} are visible to people with access to the repository. See [AUTOTITLE](/copilot/concepts/security-governance-and-network-settings/session-data).

## Review agent activity

Use `actor:Copilot` in the enterprise audit log to find actions such as creating a pull request. The `user` field identifies the person who initiated the action. When an event resulted from an agent session, `agent_session_id` links it to that session. These are records of actions, not transcripts. See [AUTOTITLE](/copilot/reference/enterprise-administrators/agentic-audit-log-events).

You can retrieve events through the enterprise audit log API. For history beyond the audit log's 180 days, stream events to your security information and event management (SIEM) platform. See [AUTOTITLE](/enterprise-cloud@latest/admin/monitoring-activity-in-your-enterprise/reviewing-audit-logs-for-your-enterprise/using-the-audit-log-api-for-your-enterprise) and [AUTOTITLE](/copilot/how-tos/administer-copilot/manage-for-enterprise/review-audit-logs).

To measure adoption rather than inspect individual actions, see [Per-user report fields](/copilot/reference/copilot-usage-metrics/copilot-usage-metrics#per-user-report-fields).

## Set spending limits

Model usage consumes {% data variables.product.prodname_ai_credits_short %}. {% data variables.copilot.copilot_business_short %} and {% data variables.copilot.copilot_enterprise_short %} include a shared pool of credits. To limit credit usage or spending beyond the pool, see [AUTOTITLE](/copilot/concepts/billing-and-usage/organizations-and-enterprises/budgets).

Sandbox charges cover compute and memory while a session runs and snapshot storage while it is stopped. For a session that uses repositories, their owner is billed. For a session without a repository, the selected owner is billed, or the user's personal account if no owner is selected. Compute and memory draw on the account's included compute allowance, shared with eligible {% data variables.product.prodname_actions %} runners.

Set a separate product- or SKU-level cloud sandbox budget. Select **Stop usage when budget limit is reached** to block additional sandbox usage in the budget's scope at 100%. See [AUTOTITLE](/billing/concepts/product-billing/cloud-and-local-sandboxes).

## Review your cloud policy

In your enterprise's **AI controls** tab, review **{% data variables.copilot.copilot_in_the_cloud_short %}**. To roll it out to a subset of your enterprise, choose **Enabled for selected organizations**, then have those organization owners review **Repository access**. Then review **{% data variables.product.prodname_copilot_short %} in {% data variables.product.prodname_mobile %}**. It defaults to enabled. You can disable it if you don't want people to use {% data variables.product.prodname_copilot_short %} in {% data variables.product.prodname_mobile %}. See [AUTOTITLE](/copilot/how-tos/administer-copilot/manage-for-enterprise/manage-agents/manage-copilot-in-the-cloud).

<!-- end expires 2027-05-30 -->
