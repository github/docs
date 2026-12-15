---
title: Scan for secrets in an on-demand security review
shortTitle: Scan for secrets on demand
allowTitleToDifferFromFilename: true
intro: Find exposed credentials while reviewing code with {% data variables.copilot.copilot_cli_short %}, {% data variables.copilot.github_copilot_app_short %}, {% data variables.product.prodname_vscode %} Chat, or supported {% data variables.copilot.copilot_sdk_short %} integrations.
versions:
  feature: copilot
contentType: how-tos
category:
  - Author and optimize with Copilot
---

> [!IMPORTANT]
> {% data reusables.copilot.secret-detection-on-demand-notice %} For more information, see [Billing notice for on-demand security reviews](#billing-notice-for-on-demand-security-reviews).

## About secret detection in security reviews

<!-- expires 2027-01-27 -->

You can add {% data variables.product.prodname_secret_scanning %} detectors to the `security-review` agent. This integration is in {% data variables.release-phases.public_preview %} and off by default until {% data variables.copilot.secret_scanning_on_demand_default_date %}. If secret detection is off, the agent still performs its existing LLM-based security review.

When secret detection is on, {% data variables.product.prodname_secret_scanning %} adds these detectors to the agent's review:

* **Provider patterns**: Detect credentials with recognizable formats. See [AUTOTITLE](/code-security/reference/secret-security/supported-secret-scanning-patterns#supported-provider-patterns).
* **Fine-tuned model**: {% data variables.product.github %}'s model analyzes surrounding code to identify likely secrets without recognizable formats, including passwords and credentials in connection strings.

<!-- end expires 2027-01-27 -->

The scanner processes code collected by the agent during the review. It does not automatically scan every changed file or search repository history. Findings are returned in the agent's security review output.

## Billing

No additional plan is required specifically for on-demand {% data variables.product.prodname_secret_scanning %}. You still need access to one of the supported {% data variables.product.prodname_copilot_short %} surfaces.

{% data reusables.copilot.secret-detection-billing %}

### Billing notice for on-demand security reviews

Review the following changes to plan for the new default. This notice applies to {% data variables.product.prodname_secret_scanning %} in the on-demand `security-review` agent. It does not change {% data variables.copilot.copilot_code-review_short %}.

#### What's changing

On {% data variables.copilot.secret_scanning_on_demand_default_date %}:

* **Default**: Eligible reviews will have {% data variables.product.prodname_secret_scanning %} on by default, instead of opt in.
* **Surfaces**: The change applies when you run the `security-review` agent on demand in {% data variables.copilot.copilot_cli_short %}, the {% data variables.copilot.github_copilot_app_short %}, {% data variables.product.prodname_vscode %} Chat (in {% data variables.product.prodname_copilot_short %} harness sessions), and supported {% data variables.copilot.copilot_sdk_short %} integrations. A review is eligible only if the surface meets the requirements in [Enabling secret detection and running a review](#enabling-secret-detection-and-running-a-review), such as {% data variables.product.github %} authentication for the SDK.

#### What isn't changing

* **On-demand only**: Secret detection runs only when you run the `security-review` agent. It does not scan in the background and does not search repository history.
* **Plan requirements**: No additional plan is required.
* **Billing**: Eligible reviews already consume {% data variables.product.prodname_secret_protection %} {% data variables.product.prodname_ai_credits_short %} during {% data variables.release-phases.public_preview %} and will continue to do so after the default changes. These charges appear under the {% data variables.product.prodname_secret_protection %} AI Credit SKU (`secret_protection_ai_unit`). For more information, see [AUTOTITLE](/billing/reference/product-and-sku-names).
* **{% data variables.copilot.copilot_code-review_short %}**: The {% data variables.copilot.copilot_code-review_short %} default does not change. Secret detection in {% data variables.copilot.copilot_code-review_short %} is still opt in. Once enabled, it runs at all review effort levels (Lite, Balanced, and Max). For more information, see [AUTOTITLE](/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/code-review#secret-protection-ai-scan).

### Estimated consumption

The following table shows the estimated {% data variables.product.prodname_ai_credits_short %} consumption of the secret scanning component of an on-demand `security-review` review.

{% data reusables.copilot.secret-detection-on-demand-estimate %}

{% data reusables.copilot.secret-detection-estimated-consumption %}

<!-- expires 2027-01-27 -->

## Enabling secret detection and running a review

Follow the steps for your {% data variables.product.prodname_copilot_short %} surface. Until {% data variables.copilot.secret_scanning_on_demand_default_date %}, you must complete these steps to opt in.

### {% data variables.copilot.copilot_cli_short %}

1. In an interactive session, run `/settings aiSecretDetection on`.
1. Then, run `/security-review`, or ask your coding agent to use the `security-review` agent.

### {% data variables.copilot.github_copilot_app_short %}

1. Open app settings, select **Experimental**, then turn on **AI secret detection**.
1. Run `/security-review`, or ask your coding agent to use the `security-review` agent.

### {% data variables.product.prodname_vscode %}

Before you begin, make sure you're using {% data variables.product.prodname_vscode %} version 1.149 or later. If your organization restricts preview features, an organization owner or enterprise owner must enable them.

1. Open the Settings editor and turn on the `chat.copilot.securityReview.secretDetection.enabled` setting.
1. In a {% data variables.product.prodname_copilot_short %} harness session in Chat, run `/security-review`.

The setting applies to new and resumed sessions. For more information, see the [{% data variables.product.prodname_vscode %} 1.149 release notes](https://code.visualstudio.com/updates/v1_149#_detect-secrets-with-security-review-preview).

### {% data variables.copilot.copilot_sdk_short %}

Before you begin, configure {% data variables.product.github %} authentication on the SDK client, for example with a token obtained through {% data variables.product.prodname_cli %} sign-in. A model-provider API key alone does not provide the {% data variables.product.github %} credential required for secret scanning. Tokens issued by an OAuth app you created are not currently supported for secret scanning. Setting the session feature flag does not bypass these requirements. For more information about SDK authentication, see [AUTOTITLE](/copilot/how-tos/copilot-sdk/auth/authenticate).

1. When creating a session, set the `SECURITY_REVIEW_FINE_TUNED_MODEL` feature flag to `true`.
1. Delegate to `security-review` from the session agent, or call `session.rpc.tasks.startAgent` with `agentType: "security-review"`.

<!-- end expires 2027-01-27 -->

## Addressing detected secrets

If the security review detects a secret, review the finding, revoke or rotate any exposed credentials, and remove the secrets from your code.

## Sharing feedback

To share feedback about the {% data variables.release-phases.public_preview %}, join the [{% data variables.product.prodname_secret_scanning %} community discussion](https://gh.io/community-secret-scanning).
