---
title: Configuring code review by GitHub Copilot
shortTitle: Configure code review
allowTitleToDifferFromFilename: true
intro: Set up {% data variables.product.prodname_copilot_short %} to review pull requests.
versions:
  feature: copilot
redirect_from:
  - /copilot/using-github-copilot/code-review/configuring-automatic-code-review-by-copilot
  - /copilot/how-tos/agents/copilot-code-review/configuring-automatic-code-review-by-copilot
  - /copilot/how-tos/agents/copilot-code-review/automatic-code-review
  - /copilot/how-tos/agents/copilot-code-review/configure-automatic-review
  - /copilot/how-tos/agents/request-a-code-review/configure-automatic-review
  - /copilot/how-tos/use-copilot-agents/request-a-code-review/configure-automatic-review
  - /copilot/how-tos/copilot-on-github/set-up-copilot/configure-automatic-review
contentType: how-tos
category:
  - Configure Copilot
---

## Introduction

You can configure {% data variables.copilot.copilot_code-review_short %} to review pull requests automatically, set your {% data variables.product.prodname_copilot_short %} review effort, and control who can request reviews. For an overview, see [AUTOTITLE](/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/code-review#automatic-pull-request-reviews).

## Configuring automatic code review for your own pull requests

You can set {% data variables.copilot.copilot_code-review_short %} to review the pull requests you create, in any repository where {% data variables.copilot.copilot_code-review_short %} is available to you.

> [!NOTE]
> Configuring automatic code review is available on the {% data variables.copilot.copilot_pro_short %}, {% data variables.copilot.copilot_pro_plus_short %}, and {% data variables.copilot.copilot_max_short %} plans, and with a {% data variables.copilot.copilot_business_short %} or {% data variables.copilot.copilot_enterprise_short %} license. It is not available for {% data variables.enterprise.prodname_managed_users %}.

{% data reusables.user-settings.copilot-settings %}
{% data reusables.copilot.code-review.user-settings-sidebar %}
1. Enable **Automatic {% data variables.copilot.copilot_code-review_short %}**.
1. Optionally, to review each new push to a pull request that {% data variables.product.prodname_copilot_short %} is already reviewing, enable **Review new pushes**.
1. Optionally, to review pull requests while they are still marked as drafts, enable **Review draft pull requests**.

A pull request can qualify for automatic review from several independent sources: your user settings, repository rulesets, or organization rulesets. These sources are evaluated separately. If more than one source applies, {% data variables.product.prodname_copilot_short %} still posts a single review. Your user settings cannot disable push or draft reviews that a ruleset has enabled. For more information, see [AUTOTITLE](/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/code-review#automatic-pull-request-reviews).

## Configuring your {% data variables.product.prodname_copilot_short %} review effort

You can choose the {% data variables.product.prodname_copilot_short %} review effort (**Lite**, **Balanced**, or **Max**) that {% data variables.copilot.copilot_code-review_short %} uses for the reviews you request.

Alternatively, you can set **Adaptive** and let {% data variables.product.prodname_copilot_short %} choose the review effort level based on the complexity and risk of your pull request. Adaptive never picks a level above the maximum review effort level set for your enterprise, organization, or repository. Unless you set a different default, the review effort level defaults to Balanced, not Adaptive.

> [!NOTE] Adaptive is currently in {% data variables.release-phases.public_preview %} and subject to change.

Your choice applies to automatic reviews and to reviews you request manually. For an overview of the levels and how {% data variables.product.prodname_copilot_short %} decides which to use, see [AUTOTITLE](/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/code-review#review-effort-level).

{% data reusables.user-settings.copilot-settings %}
{% data reusables.copilot.code-review.user-settings-sidebar %}
1. Next to "Review effort level," select the {% data variables.product.prodname_copilot_short %} review effort for reviews you request.
   * **Lite**: Standard review.
   * **Balanced**: Deeper analysis of complex logic, security-sensitive code, and cross-service changes.
   * **Max**: The highest-effort review. Uses multiple high-reasoning models for the most intensive review of pull requests that require the most scrutiny.
   * **Adaptive**: Let {% data variables.product.prodname_copilot_short %} choose the review effort level based on the complexity and risk of your pull request.

To return to the built-in default, select the **Default** option at the top of the menu. Until you choose a specific level, the control shows the built-in default, **Default (Balanced)**.

Your {% data variables.product.prodname_copilot_short %} review effort is independent of **Automatic {% data variables.copilot.copilot_code-review_short %}**. Turning automatic review off does not clear your {% data variables.product.prodname_copilot_short %} review effort or stop it from applying to reviews you request manually.

## Configuring automatic code review for a repository

You can enable automatic code reviews for a repository and customize how code reviews are performed.

### Enabling automatic reviews

{% data reusables.repositories.navigate-to-repo %}
{% data reusables.repositories.sidebar-settings %}
{% data reusables.repositories.repo-rulesets-settings %}
{% data reusables.repositories.repo-new-ruleset %}
1. Under "Target branches," click **Add target** and choose one of the options—for example, **Include default branch** or **Include all branches**.
{% data reusables.copilot.auto-code-review-steps %}

### Customizing {% data variables.copilot.copilot_code-review_short %}

You can configure how {% data variables.copilot.copilot_code-review_short %} completes code reviews in your repository.

{% data reusables.repositories.navigate-to-repo %}
{% data reusables.repositories.sidebar-settings %}
1. {% data reusables.user-settings.code-planning-automation %} click **{% octicon "copilot" aria-hidden="true" aria-label="copilot" %} {% data variables.product.prodname_copilot_short %}**, then **Code review**.
1. To choose the depth of {% data variables.product.prodname_copilot_short %} code reviews, next to "Review effort level," select the effort level for automatic reviews in this repository.
   * **Lite**: Standard review.
   * **Balanced**: Deeper analysis of complex logic, security-sensitive code, and cross-service changes.
   * **Max**: The highest-effort review. Uses multiple high-reasoning models for the most intensive review of pull requests that require the most scrutiny.
   * **Adaptive**: Let {% data variables.product.prodname_copilot_short %} choose the review effort level based on the complexity and risk of your pull request.

   Balanced and Max reviews use more {% data variables.product.prodname_ai_credits_short %}, and may consume marginally more {% data variables.product.prodname_actions %} minutes. See [AUTOTITLE](/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/code-review#estimated-consumption).
1. To limit the review effort available within the repository, next to "Maximum review effort," select **No limit**, **Lite**, **Balanced**, or **Max**.

   If Adaptive is the default for the repository, {% data variables.product.prodname_copilot_short %} won't select a review effort level above the configured maximum.
1. To choose whether {% data variables.product.prodname_copilot_short %} can approve pull requests in your repository, configure the settings under "Auto-approval."
   * **Allow {% data variables.product.prodname_copilot_short %} to approve pull requests**: Toggle on to let {% data variables.product.prodname_copilot_short %} submit approving reviews.
   * **Allow {% data variables.product.prodname_copilot_short %} approvals to count toward merge requirements**: Toggle on so {% data variables.product.prodname_copilot_short %} approvals can satisfy pull request approval requirements.
   * **File paths**: Optionally, limit which pull requests count toward merge requirements. Enter one file glob per line to count approvals only on pull requests where every changed file matches one of the globs. Leave blank to count approvals for all files. Up to 15 globs are supported.

1. Optionally, to block reviews that people request with an external {% data variables.product.prodname_copilot_short %} license in this repository, enable **Block reviews requested with an external {% data variables.product.prodname_copilot_short %} license**. This setting does not stop automatic reviews from rulesets. If it is enabled for your organization, you cannot turn it off for the repository. See [AUTOTITLE](/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/code-review#reviews-requested-with-an-external-copilot-license).
1. To prevent {% data variables.product.prodname_copilot_short %} from searching public repositories for context during reviews, turn off **Search public repositories**. This setting is on by default.

   > [!NOTE]
   > {% data reusables.copilot.code-review.cross-repo-context-preview-note %}

1. To choose which comments {% data variables.product.prodname_copilot_short %} includes in reviews, next to "Filter comments by severity," select an option. {% data variables.product.prodname_copilot_short %} always includes high-severity comments.
   * **Show all comments**: Include comments of every severity. This is the default.
   * **Show medium and high**: Filter out low-severity comments.
   * **Show high only**: Filter out low- and medium-severity comments.

   The filter applies to both manual and automatic reviews in the repository. {% data variables.product.prodname_copilot_short %} doesn't post the comments it filters out.

## Configuring automatic code review for repositories in an organization

You can enable automatic code reviews for repositories in your organization and customize how code reviews are performed.

### Enabling automatic reviews

{% data reusables.profile.access_org %}
{% data reusables.profile.org_settings %}
{% data reusables.organizations.access-ruleset-settings %}
{% data reusables.repositories.repo-new-ruleset %}
1. Under "Target repositories," click **Add target** and choose either **Include by pattern** or **Exclude by pattern**.
1. Type a pattern that matches the repository names you want to target—for example, `*feature` to match all repositories with names ending in `feature`.

   For pattern-matching syntax, see [AUTOTITLE](/organizations/managing-organization-settings/creating-rulesets-for-repositories-in-your-organization#using-fnmatch-syntax).

1. Click **Add inclusion pattern** or **Add exclusion pattern**.
1. Repeat for any additional patterns.

   > [!NOTE]
   > You can add multiple targeting criteria to the same ruleset. Exclusion patterns are applied after inclusion patterns. For example, you could include any repositories matching the pattern `*cat*`, and specifically exclude a repository matching the pattern `not-a-cat`.

{% data reusables.copilot.auto-code-review-steps %}

### Customizing {% data variables.copilot.copilot_code-review_short %}

You can configure how {% data variables.copilot.copilot_code-review_short %} completes code reviews in repositories in your organization.

{% data reusables.profile.access_org %}
{% data reusables.profile.org_settings %}
1. {% data reusables.user-settings.code-planning-automation %} click **{% octicon "copilot" aria-hidden="true" aria-label="copilot" %} {% data variables.product.prodname_copilot_short %}**, then **Code review**.
1. To choose the depth of {% data variables.product.prodname_copilot_short %} code reviews, under "General," next to "Default review effort level," select the default effort level for automatic reviews in repositories in your organization. Repositories can override this default.
   * **Lite**: Standard review.
   * **Balanced**: Deeper analysis of complex logic, security-sensitive code, and cross-service changes.
   * **Max**: The highest-effort review. Uses multiple high-reasoning models for the most intensive review of pull requests that require the most scrutiny.
   * **Adaptive**: Let {% data variables.product.prodname_copilot_short %} choose the review effort level based on the complexity and risk of your pull request.

    Balanced and Max reviews use more {% data variables.product.prodname_ai_credits_short %}, and may consume marginally more {% data variables.product.prodname_actions %} minutes. See [AUTOTITLE](/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/code-review#estimated-consumption).
1. To limit the review effort available across the organization, next to "Maximum review effort," select **No limit**, **Lite**, **Balanced**, or **Max**. This maximum applies to every repository in the organization. Repositories can choose the selected effort level or a lower level, but cannot exceed the maximum.

   If Adaptive is the default, {% data variables.product.prodname_copilot_short %} won't select a review effort level above the configured maximum.
1. To choose how {% data variables.product.prodname_ai_credits_short %} usage associated with members who have paid {% data variables.product.prodname_copilot_short %} licenses is billed, next to **Choose how members with a {% data variables.product.prodname_copilot_short %} license are billed**, select an option.
   * **Default**: Bill the organization that owns the repository. This option appears when an administrator has not saved a billing choice.
   * **Member**: Use the member's {% data variables.product.prodname_copilot_short %} entitlement. If the member's quota is exhausted, the code review fails.
   * **Organization**: Bill the organization that owns the repository.

   If your enterprise enforces a billing choice, you cannot override it at the organization level.

   This choice applies to both manually requested and automatic code reviews, and changes billing only. It does not grant access to {% data variables.copilot.copilot_code-review_short %} or enable reviews for members without a license. To use **Organization**, {% data variables.product.prodname_ai_credits_short %} paid usage must be enabled for the organization. Setting a budget is optional. See [AUTOTITLE](/copilot/concepts/billing-and-usage/organizations-and-enterprises/billing#what-happens-if-i-exceed-my-included-ai-credits).
1. To choose whether {% data variables.product.prodname_copilot_short %} can approve pull requests in your repositories, select an option under "Approvals," next to "Count {% data variables.product.prodname_copilot_short %} approvals toward merge requirements."
   * **Enabled everywhere**: {% data variables.product.prodname_copilot_short %} approvals can count toward merge requirements in every repository in the organization.
   * **Let repositories decide**: Repository admins can decide this in repository settings.
   * **Enable for selected repositories**: {% data variables.product.prodname_copilot_short %} approvals can count toward merge requirements only in the repositories you select. If you choose this option, also assign the repositories you want to enable this for.
   * **Disabled everywhere**: {% data variables.product.prodname_copilot_short %} approvals cannot count toward merge requirements in any repository in the organization.

1. Optionally, to block reviews that people request with an external {% data variables.product.prodname_copilot_short %} license in your organization's repositories, enable **Block reviews requested with an external {% data variables.product.prodname_copilot_short %} license**. This setting does not stop automatic reviews from rulesets. It applies to every repository in the organization, and repository administrators cannot turn it off.

## Configuring automatic code review for an enterprise

You can enable automatic code reviews for your enterprise and customize how code reviews are performed.

### Enabling automatic reviews

1. Create an enterprise-level branch ruleset. See [AUTOTITLE](/enterprise-cloud@latest/admin/enforcing-policies/enforcing-policies-for-your-enterprise/enforcing-policies-for-code-governance).
1. Target the organizations and repositories where {% data variables.copilot.copilot_code-review_short %} should run automatically.
1. Enable the **Automatically request {% data variables.copilot.copilot_code-review_short %}** policy.
1. Optionally, enable automatic reviews for draft pull requests and after each push to a pull request.
1. Click **Create**.

### Customizing {% data variables.copilot.copilot_code-review_short %}

You can configure how {% data variables.copilot.copilot_code-review_short %} completes code reviews for your enterprise.

{% data reusables.enterprise-accounts.access-enterprise %}
{% data reusables.enterprise-accounts.ai-controls-tab %}
{% data reusables.enterprise-accounts.copilot-features-and-clients %}
1. Next to "{% data variables.copilot.copilot_code-review_short %}", select a policy.
1. To choose the depth of {% data variables.product.prodname_copilot_short %} code reviews, next to "Default review effort level," select the default effort level for your enterprise. Organizations and repositories can override this default. Alternatively, select **Adaptive** to let {% data variables.product.prodname_copilot_short %} choose the review effort level based on the risk and complexity of the pull request.
1. To limit the review effort available across the enterprise, next to "Maximum review effort," select **No limit**, **Lite**, **Balanced**, or **Max**. Organizations and repositories can choose the selected effort level or a lower level, but cannot exceed the maximum.

   If Adaptive is the default, {% data variables.product.prodname_copilot_short %} won't select a review effort level above the configured maximum.
1. To choose who is billed for {% data variables.copilot.copilot_code-review_short %} usage by members with a paid {% data variables.product.prodname_copilot_short %} license, next to "Choose how members with a {% data variables.product.prodname_copilot_short %} license are billed," select a policy.
   * **Default**: Bill the organization that owns the repository. This option appears when an administrator has not saved a billing choice.
   * **Member**: Use the member's {% data variables.product.prodname_copilot_short %} entitlement for organizations in the enterprise.
   * **Organization**: Bill the organization that owns the repository.
   * **Let organizations decide**: Organization owners can choose how to bill usage associated with members who have paid {% data variables.product.prodname_copilot_short %} licenses.

   This policy changes billing only and does not enable reviews for members without a license.

   Organizations billed must have {% data variables.product.prodname_ai_credits_short %} paid usage enabled. Setting a budget is optional.
1. To choose whether {% data variables.product.prodname_copilot_short %} can approve pull requests in your organizations, next to "Allow {% data variables.product.prodname_copilot_short %} to approve pull requests," select a policy.
   * **Let organizations decide**: Organization owners can choose whether to enable {% data variables.product.prodname_copilot_short %} approvals.
   * **Enable for selected organizations**: {% data variables.product.prodname_copilot_short %} approvals are enabled only for the organizations you select.
   * **Disabled everywhere**: Organizations cannot enable {% data variables.product.prodname_copilot_short %} approvals. This is the default.

## Configuring dependency scans

Enable **Dependency vulnerabilities** or **License compliance** to include the respective scan in pull request reviews on {% data variables.product.prodname_dotcom_the_website %}. The scans are off by default.

Organization settings provide the default for repositories in the organization. A repository administrator can override either setting for an individual repository. After a repository setting is changed, the repository keeps its own value.

For information about what the scans check and their limits, see [AUTOTITLE](/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/code-review#dependency-scans).

### Set the organization defaults

{% data reusables.profile.access_org %}
{% data reusables.profile.org_settings %}
1. {% data reusables.user-settings.code-planning-automation %} click **{% octicon "copilot" aria-hidden="true" aria-label="copilot" %} {% data variables.product.prodname_copilot_short %}**, then **Code review**.
1. Under "Security," turn **Dependency vulnerabilities** or **License compliance** on or off.

### Override a setting for a repository

{% data reusables.repositories.navigate-to-repo %}
{% data reusables.repositories.sidebar-settings %}
1. {% data reusables.user-settings.code-planning-automation %} click **{% octicon "copilot" aria-hidden="true" aria-label="copilot" %} {% data variables.product.prodname_copilot_short %}**, then **Code review**.
1. Under "Security," turn **Dependency vulnerabilities** or **License compliance** on or off.

## Enabling {% data variables.product.prodname_secret_protection_ai_scan %}

Enable **{% data variables.product.prodname_secret_protection_ai_scan %}** to include secret detection in pull request reviews. The setting is opt in. Once enabled, secret detection runs at all review effort levels (Lite, Balanced, and Max). For more information, see [Review effort level](/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/code-review#review-effort-level).

Organization settings provide the default for repositories in the organization. Repository administrators can override the default for individual repositories.

### Set the organization default

{% data reusables.profile.access_org %}
{% data reusables.profile.org_settings %}
1. {% data reusables.user-settings.code-planning-automation %} click **{% octicon "copilot" aria-hidden="true" aria-label="copilot" %} {% data variables.product.prodname_copilot_short %}**, then **Code review**.
1. Under "Security," turn **{% data variables.product.prodname_secret_protection_ai_scan %}** on or off.

### Override the setting for a repository

{% data reusables.repositories.navigate-to-repo %}
{% data reusables.repositories.sidebar-settings %}
1. {% data reusables.user-settings.code-planning-automation %} click **{% octicon "copilot" aria-hidden="true" aria-label="copilot" %} {% data variables.product.prodname_copilot_short %}**, then **Code review**.
1. Under "Security," turn **{% data variables.product.prodname_secret_protection_ai_scan %}** on or off. If you have not set a repository override, the repository uses the organization default.

To run a review, request {% data variables.product.prodname_copilot_short %} on a pull request or configure automatic reviews. See [AUTOTITLE](/copilot/how-tos/use-copilot-agents/use-code-review).

For information about what the scan detects and how it is billed, see [AUTOTITLE](/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/code-review#secret-protection-ai-scan).

## Configuring {% data variables.copilot.copilot_code-review_short %} with the API

You can use the {% data variables.product.github %} REST and GraphQL APIs to manage some {% data variables.copilot.copilot_code-review_short %} settings.

* **Enterprise**: Enable or disable {% data variables.copilot.copilot_code-review_short %} for all organizations, or let organization owners decide.
* **Organization**: Enable or disable {% data variables.copilot.copilot_code-review_short %} when the enterprise lets organization owners decide, set the default review effort level, and configure the runner that {% data variables.copilot.copilot_code-review_short %} uses.
* **Repository**: Set the review effort level, filter comments by severity, and choose whether reviews use custom instructions and MCP servers.

Other settings on this page, such as maximum review effort, billing, and approvals, are not available through the API. For more information, see [AUTOTITLE](/rest/copilot/copilot-code-review) and [GraphQL API reference for {% data variables.product.prodname_copilot_short %}](/graphql/reference/copilot).
