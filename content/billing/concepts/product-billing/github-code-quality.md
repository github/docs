---
title: '{% data variables.product.prodname_code_quality %} billing'
intro: 'In addition to standard {% data variables.product.prodname_actions %} minutes, {% data variables.product.prodname_code_quality %} billing has two parts: a per-committer license and {% data variables.product.prodname_ai_credit_singular %} usage for AI-powered features.'
product: '{% data reusables.gated-features.code-quality-availability %}'
versions:
  feature: code-quality
shortTitle: GitHub Code Quality
contentType: concepts
docsTeamMetrics:
  - code-quality
category:
  - Understand product costs
---

## How {% data variables.product.prodname_code_quality %} billing is measured

Use of {% data variables.product.prodname_code_quality_short %} incurs three types of costs for an organization:

* [{% data variables.product.prodname_actions %} minutes](#github-actions-minutes)
* [{% data variables.product.prodname_ai_credits %}](#github-ai-credits)
* [Active and unique committers](#active-and-unique-committers)

### {% data variables.product.prodname_actions %} minutes

{% data variables.product.prodname_code_quality_short %} scans run as {% data variables.product.prodname_actions %} workflows and consume {% data variables.product.prodname_actions %} minutes, unless you use self-hosted runners. See [AUTOTITLE](/billing/concepts/product-billing/github-actions).

In a detailed usage report, you can identify usage from {% data variables.product.prodname_code_quality_short %} scans by filtering the `workflow_path` field for `{% data variables.code-quality.workflow_name_billing %}`.

### {% data variables.product.prodname_ai_credits %}

{% data variables.product.prodname_code_quality_short %} features that use AI models consume {% data variables.product.prodname_ai_credits_short %} from your shared {% data variables.product.prodname_ai_credits_short %} pool, rather than a separate {% data variables.product.prodname_code_quality_short %} allowance. Each interaction is priced based on the number of tokens consumed, where 1 {% data variables.product.prodname_ai_credit_singular %} = {% data variables.product.prodname_ai_credits_value %}. 

{% data reusables.code-quality.model-usage %}

For more information about how {% data variables.product.prodname_ai_credits_short %} work, see [AUTOTITLE](/copilot/concepts/billing-and-usage/organizations-and-enterprises/billing).

### Active and unique committers

{% data variables.product.prodname_code_quality_short %} is a standalone product with its own license, and does not consume {% data variables.product.prodname_GH_advanced_security %} or any other product's licenses. {% data variables.product.prodname_github_app %} bots are ignored. For information about differences between bot and machine accounts, see [AUTOTITLE](/apps/oauth-apps/building-oauth-apps/differences-between-github-apps-and-oauth-apps#machine-vs-bot-accounts).

* Your license usage is calculated based on the number of unique, active committers to repositories with {% data variables.product.prodname_code_quality_short %} enabled. 
* Each **active committer** uses **one {% data variables.product.prodname_code_quality_short %} license**. 
* A committer is considered active if one of their commits has been pushed to the repository within the last 90 days, regardless of when it was originally authored.

To understand your license usage, and which licenses you can free up, it helps to distinguish between active and unique committers. You can see the number of licenses you're using on the **Licensing** page for your organization or enterprise, shown as **"Consumed licenses"**:
* **Active committers** are committers who contributed to at least one repository and have a {% data variables.product.prodname_team %} or {% data variables.product.prodname_enterprise %} license with your organization or enterprise. This includes members, enterprise-managed users, external collaborators, and people with a pending invitation to join your organization or enterprise.
* **Unique committers** is the number of active committers who contributed only to one repository, or only to repositories in one organization. You can free these licenses for the next billing period by disabling {% data variables.product.prodname_code_quality_short %} for that repository or organization. This doesn't reduce your license charge for the current period.

Users can contribute to multiple repositories or organizations. Usage is measured across the whole organization or enterprise to ensure that each member uses one license regardless of how many repositories or organizations the user contributes to.

To see which committers and repositories contribute to your license usage, download the {% data variables.product.prodname_code_quality_short %} CSV report from the **Licensing** page. See [AUTOTITLE](/billing/how-tos/products/download-license-use).

## Billing prerequisites

{% data variables.product.prodname_code_quality_short %} is available only for repositories owned by organizations. Personal repositories (public or private) cannot enable {% data variables.product.prodname_code_quality_short %}. Plan and billing requirements depend on repository visibility and whether you use AI features.

### Billing requirements by repository visibility

For {% data variables.product.prodname_team %} and {% data variables.product.prodname_ghe_cloud %}, if your organization or enterprise isn't on an active {% data variables.product.prodname_code_quality_short %} trial, billing must be set up and active before you can enable {% data variables.product.prodname_code_quality_short %} on private or internal repositories. Public repositories owned by organizations can enable {% data variables.product.prodname_code_quality_short %} without a paid plan or an active billing path.

If billing lapses or is removed after {% data variables.product.prodname_code_quality_short %} is already enabled, this check leaves existing settings unchanged on already-enabled repositories. New enablement on private or internal repositories is blocked until billing is restored.

To check or update your billing settings, see [AUTOTITLE](/billing/how-tos/set-up-payment/manage-payment-info). To enable {% data variables.product.prodname_code_quality_short %} after resolving a billing issue, see [AUTOTITLE](/code-security/how-tos/maintain-quality-code/enable-code-quality).

{% ifversion fpt %}

### Behavior on {% data variables.product.prodname_free_team %}

Organizations on {% data variables.product.prodname_free_team %} can enable {% data variables.product.prodname_code_quality_short %} on public repositories. Enabling {% data variables.product.prodname_code_quality_short %} on private or internal repositories requires a paid organization plan.

{% data variables.product.prodname_code_quality_short %} skips {% data variables.product.prodname_codeql %} scans on private or internal repositories, such as when a repository's visibility changes to private or an organization downgrades to {% data variables.product.prodname_free_team %}. Existing settings are kept so scans can resume with the same settings if you upgrade your organization to a paid plan or make the repository public. See [AUTOTITLE](/billing/how-tos/manage-plan-and-licenses/upgrade-plan).

{% endif %}

### Billing checks for AI features

Because AI features consume {% data variables.product.prodname_ai_credits_short %}, {% data variables.product.github %} checks billing eligibility for all repositories, including public repositories, before you turn on **{% data variables.code-quality.recent_suggestions %}** scans or assign findings to {% data variables.product.prodname_copilot_short %}.

When billing is unavailable or does not allow additional usage:

* Turning on **{% data variables.code-quality.recent_suggestions %}** scans in repository settings or through the REST API is blocked. You can still turn off **{% data variables.code-quality.recent_suggestions %}** scans on a repository where they are already enabled.
* Assigning findings to {% data variables.product.prodname_copilot_short %} is disabled on both the **{% data variables.code-quality.all_findings %}** and **{% data variables.code-quality.recent_suggestions %}** pages, with a banner and message explaining that AI usage is unavailable. You can still view and dismiss findings.

## Further reading

* [AUTOTITLE](/code-security/tutorials/improve-code-quality/catch-issues-before-merge)
* [AUTOTITLE](/billing/concepts/product-billing/github-actions)
* [AUTOTITLE](/copilot/concepts/billing-and-usage/organizations-and-enterprises/billing)
