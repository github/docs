---
title: Agentic code review
shortTitle: Code review
allowTitleToDifferFromFilename: true
intro: 'Use {% data variables.product.prodname_copilot %} for agentic code review locally or in the cloud to identify issues and suggest fixes you can apply directly to your work.'
product: '{% data reusables.copilot.plans.permission-paid-plans-cfi %}<br><a href="https://github.com/settings/copilot/code_review?utm_source=ccr-docs-cta-enable-ccr-discount&utm_medium=docs&utm_campaign=github-copilot-day-during-post-event-dec-2026" target="_blank" class="btn btn-primary mt-3 mr-3 no-underline"><span>Enable Agentic code review</span> {% octicon "link-external" height:16 %}</a>'
versions:
  feature: copilot
redirect_from:
  - /copilot/code-review
  - /copilot/concepts/code-review/code-review
  - /copilot/concepts/code-review
  - /copilot/how-tos/use-copilot-agents/request-a-code-review/manage-tools
  - /copilot/concepts/agents/code-review
contentType: concepts
category:
  - Learn about Copilot
  - All day breakfast - Review your way to a sunny day
  - Move review earlier and make it smarter
---

<!-- expires 2026-12-31 -->
> [!NOTE]
> {% data reusables.copilot.code-review.promotional-discount %}
<!-- end expires 2026-12-31 -->

## Introduction

{% data variables.copilot.copilot_code-review_short %} reviews code written in any language, and provides feedback. It reviews your code from multiple angles to identify issues and suggest fixes. You can apply suggested changes with a couple of clicks.

## Availability

{% data variables.copilot.copilot_code-review_short %} is supported on the following surfaces. To learn how to request a code review on each surface, see the links below.

* {% data variables.product.prodname_dotcom_the_website %}, see [AUTOTITLE](/copilot/how-tos/copilot-on-github/use-copilot-agents/copilot-code-review).
* {% data variables.product.prodname_cli %}. For the cloud experience, see [AUTOTITLE](/copilot/how-tos/use-copilot-agents/use-code-review?tool=cli). For local reviews, see [Local code review](#local-code-review).
* {% data variables.copilot.github_copilot_app %}. For the cloud experience, use the CLI instructions linked above. For local reviews, see [Local code review](#local-code-review).
* {% data variables.product.prodname_mobile %}, see [AUTOTITLE](/copilot/how-tos/use-copilot-agents/use-code-review?tool=mobile).
* {% data variables.product.prodname_vscode_shortname %}, see [AUTOTITLE](/copilot/how-tos/use-copilot-agents/use-code-review?tool=vscode). For local reviews, see [Local code review](#local-code-review).
* {% data variables.product.prodname_vs %}, see [AUTOTITLE](/copilot/how-tos/use-copilot-agents/use-code-review?tool=visualstudio). For local reviews, see [Local code review](#local-code-review).
* Xcode, see [AUTOTITLE](/copilot/how-tos/use-copilot-agents/use-code-review?tool=xcode). For local reviews, see [Local code review](#local-code-review).
* JetBrains IDEs, see [AUTOTITLE](/copilot/how-tos/use-copilot-agents/use-code-review?tool=jetbrains). For local reviews, see [Local code review](#local-code-review).
* Azure DevOps, see [Get started with {% data variables.copilot.copilot_code-review_short %} for pull requests](https://learn.microsoft.com/en-us/azure/devops/repos/git/copilot-code-reviews?view=azure-devops) in the Microsoft Learn documentation.

> [!NOTE]
> If you receive {% data variables.product.prodname_copilot_short %} from an organization, your organization must enable the **{% data variables.copilot.copilot_code-review_short %}** option in the {% data variables.product.prodname_copilot_short %} policy settings. This applies to reviews on {% data variables.product.prodname_dotcom_the_website %} or in {% data variables.product.prodname_mobile %}. See [AUTOTITLE](/copilot/how-tos/administer-copilot/manage-for-organization/manage-policies).

## Local code review

You can ask {% data variables.product.prodname_copilot_short %} to review your local code changes before you commit them or open a pull request. You can start a local review in the surfaces below, using the `/review` slash command.

* **{% data variables.copilot.copilot_cli_short %}**: Reviews your code changes. You can add a prompt, path, or file pattern to narrow the review. See [AUTOTITLE](/copilot/how-tos/copilot-cli/use-copilot-cli/agentic-code-review).
* **{% data variables.copilot.github_copilot_app %}**: Reviews the changes in your current session. See [AUTOTITLE](/copilot/reference/github-copilot-app-reference/slash-commands).
* **In your IDE**: Reviews the changes in your current session. See [AUTOTITLE](/copilot/how-tos/copilot-in-your-ide/use-copilot-agents/agentic-code-review).

## {% data variables.copilot.copilot_code-review_short %} without a {% data variables.product.prodname_copilot_short %} license

Organization members **without a {% data variables.product.prodname_copilot_short %} license** can use {% data variables.copilot.copilot_code-review_short %} on {% data variables.product.prodname_dotcom_the_website %}. An enterprise administrator or organization owner must enable it. This capability is available to organizations on **{% data variables.copilot.copilot_business_short %}** and **{% data variables.copilot.copilot_enterprise_short %}** plans, and to organizations in enterprises that use **{% data variables.product.prodname_copilot_short %} access**. The organization doesn't need to assign any {% data variables.product.prodname_copilot_short %} licenses. For steps, see [AUTOTITLE](/copilot/how-tos/administer-copilot/manage-for-organization/enable-copilot-code-review) or [AUTOTITLE](/copilot/how-tos/administer-copilot/manage-for-enterprise/manage-agents/enable-copilot-code-review#allowing-reviews-without-a-copilot-license).

### Enabling code review for users without a license

To allow organization members without a {% data variables.product.prodname_copilot_short %} license to use {% data variables.copilot.copilot_code-review_short %}, you must enable two policies:

1. **{% data variables.product.prodname_ai_credits_short %} paid usage**. Enable this policy first. It allows the enterprise or organization to incur charges for {% data variables.copilot.copilot_code-review_short %} {% data variables.product.prodname_ai_credits_short %} usage.
1. **Allow members without a {% data variables.product.prodname_copilot_short %} license to use {% data variables.copilot.copilot_code-review_short %} in {% data variables.product.prodname_dotcom_the_website %}**. This sub-policy enables {% data variables.copilot.copilot_code-review_short %} for users without a license.

The second policy has these characteristics:

* It is disabled by default.
* Once this policy is set at the enterprise level, it becomes **visible, but not editable** at the organization level.
* The policy is **most restrictive**. {% data variables.copilot.copilot_code-review_short %} is only available in repositories under an organization where you have explicitly enabled the policy.

### How it works for users without a license

When both policies are enabled, users without a {% data variables.product.prodname_copilot_short %} license can request a review from {% data variables.copilot.copilot_code-review_short %} on their pull requests in the organization's repositories.

In repositories where automatic code review is enabled, {% data variables.product.prodname_copilot_short %} automatically reviews all pull requests. This happens regardless of whether the author has a {% data variables.product.prodname_copilot_short %} license. For more information about how to configure automatic code review, see [AUTOTITLE](/copilot/how-tos/copilot-on-github/set-up-copilot/configure-code-review).


{% data variables.copilot.copilot_code-review_short %} for users without a license is not available in IDEs.

## Agentic capabilities for {% data variables.copilot.copilot_code-review_short %}

{% data variables.copilot.copilot_code-review_short %} utilizes agentic capabilities to extend its functionality.

* **Full project context gathering**. This provides more specific, accurate, and contextually aware code reviews. This capability analyzes your entire repository to better understand the context of code changes.
* **Cross-repository context**. On {% data variables.product.prodname_dotcom_the_website %}, {% data variables.product.prodname_copilot_short %} can search the default branch of related public repositories during a review to find code that depends on your change and related context, such as documentation. Repository administrators can manage this with the **Search public repositories** setting. If you receive {% data variables.product.prodname_copilot_short %} from an organization or enterprise, the **Opt in to preview features** policy must be enabled. See [Opting in to previews or feedback](/copilot/how-tos/administer-copilot/manage-for-organization/manage-policies#opting-in-to-previews-or-feedback).

  > [!NOTE]
  > {% data reusables.copilot.code-review.cross-repo-context-preview-note %}

* **The ability to pass suggestions to {% data variables.copilot.copilot_cloud_agent %}**. This automates creating a new pull request against your branch with the suggested fixes applied. Passing suggestions to {% data variables.copilot.copilot_cloud_agent %} is in public preview and subject to change.

These capabilities are enabled automatically for all plans that include {% data variables.copilot.copilot_code-review_short %}. See [Review effort level](#review-effort-level) later in this article for information about choosing between Lite, Balanced, and Max analysis levels.

If {% data variables.product.prodname_actions %} is unavailable or if Actions workflows used by {% data variables.copilot.copilot_code-review_short %} fail, reviews will still be generated. However, they will not include the additional features provided by the agentic capabilities.

### Usage of {% data variables.product.prodname_actions %} runners for agentic capabilities in code review

{% data variables.copilot.copilot_code-review_short %} uses {% data variables.product.prodname_actions %} to run the agentic capabilities, including full project context gathering and passing suggestions to {% data variables.copilot.copilot_cloud_agent %}. By default, {% data variables.copilot.copilot_code-review_short %} uses standard {% data variables.product.prodname_dotcom %}-hosted runners. You can also upgrade to larger {% data variables.product.prodname_dotcom %}-hosted runners for better performance, or use self-hosted runners.

> [!NOTE]
> Usage of larger {% data variables.product.prodname_dotcom %}-hosted runners is billed at a higher per-minute rate. Self-hosted runners do not consume {% data variables.product.prodname_actions %} minutes.

You do not need to have {% data variables.product.prodname_actions %} enabled in your organization or enterprise to use the agentic capabilities in code review.

If your organization has disabled {% data variables.product.prodname_dotcom %}-hosted runners, the agentic capabilities will not be available. In this case, code reviews will fall back to a more limited review. Organizations in this situation can use self-hosted runners.

For more information on configuring runners, see [AUTOTITLE](/copilot/how-tos/copilot-on-github/set-up-copilot/configure-runners).

You can view the {% data variables.product.prodname_actions %} minutes associated with {% data variables.copilot.copilot_code-review_short %} runs. For more information, see [{% data variables.product.prodname_actions %} minutes for code review](/copilot/reference/copilot-billing/models-and-pricing#pricing-and-usage-cost-considerations-for-copilot-code-review).

### Estimated consumption

The following table shows the estimated {% data variables.product.prodname_ai_credits_short %} consumption of a single review at each review effort level.

{% data reusables.copilot.code-review.estimated-consumption %}

Repository and organization administrators can set the default review effort level for automatic code reviews. For configuration steps, see [AUTOTITLE](/copilot/how-tos/copilot-on-github/set-up-copilot/configure-code-review#customizing-copilot-code-review-1).

## Code review usage and billing

<!-- expires 2026-12-31 -->
> [!NOTE]
> {% data reusables.copilot.code-review.promotional-discount %}
<!-- end expires 2026-12-31 -->

Each time {% data variables.product.prodname_copilot_short %} reviews a pull request or reviews code in your IDE, the interaction consumes {% data variables.product.prodname_ai_credits_short %}. The amount depends on the model used and the number of tokens processed.

Code reviews have two cost components: {% data variables.product.prodname_ai_credits_short %} for the model interaction (the review itself), and {% data variables.product.prodname_actions %} minutes for the agentic capabilities (context gathering and tool use). For more information on {% data variables.product.prodname_actions %} usage, see [Usage of {% data variables.product.prodname_actions %} runners for agentic capabilities in code review](#usage-of-github-actions-runners-for-agentic-capabilities-in-code-review).

When a repository automatically requests a review billed to a member, {% data variables.product.prodname_ai_credits_short %} consumption is attributed to the pull request author. If another user manually requests a review, consumption is attributed to that user instead.

For pull requests authored by {% data variables.copilot.copilot_cloud_agent %}, usage is attributed first to the human co-author associated with the change. If the co-author cannot be billed, usage is billed directly to the organization.

For pull requests authored by other bots, or when a bot requests the review, usage is billed directly to the organization. These pull requests are eligible for agentic review.

Dependency vulnerability and license compliance scans add to the {% data variables.product.prodname_ai_credits_short %} a review uses.

Enterprise or organization owners can choose the billing source for requests associated with organization members who have paid {% data variables.product.prodname_copilot_short %} licenses. They can bill the member's entitlement or the organization that owns the repository. Billing the organization requires {% data variables.product.prodname_ai_credits_short %} paid usage, but a budget is optional. This choice applies to both manually requested and automatic code reviews, and changes billing only. On its own, it does not grant access to {% data variables.copilot.copilot_code-review_short %}.

### Default billing for licensed members

If an administrator has not saved a billing choice, eligible reviews associated with members who have paid {% data variables.product.prodname_copilot_short %} licenses are billed to the organization that owns the repository. Organization settings respect inherited enterprise policies.

To bill members' entitlements instead, select **Member** in your enterprise or organization settings. Organization-funded reviews can increase your organization's spending.

The separate setting for members without a {% data variables.product.prodname_copilot_short %} license is off by default. Choosing a billing source for licensed members does not enable access for members without a license or change {% data variables.product.prodname_actions %} billing.

### Users without a {% data variables.product.prodname_copilot_short %} license or plan that includes {% data variables.copilot.copilot_code-review_short %}

Users without access to {% data variables.copilot.copilot_code-review_short %} do not have a monthly allowance of {% data variables.product.prodname_ai_credits_short %} for it. This includes users who have no {% data variables.product.prodname_copilot_short %} license and users on the {% data variables.copilot.copilot_free_short %} plan, which does not include {% data variables.copilot.copilot_code-review_short %}.

When {% data variables.copilot.copilot_code-review_short %} is enabled for these users, any {% data variables.product.prodname_ai_credits_short %} they consume are billed directly to the organization or enterprise as paid additional usage. This applies to both manually requested reviews and automatic code reviews.

{% data variables.product.prodname_ai_credits_short %} consumed by these users are not attributed to any individual user's budget. They appear as additional usage in billing reports.

### What happens when a budget is reached

For {% data variables.copilot.copilot_business_short %} and {% data variables.copilot.copilot_enterprise_short %}, code review access is governed by the budgets that apply to the selected billing source. If usage is billed to a user, code reviews are blocked when the user reaches their budget. If usage is billed to an organization, code reviews are blocked when the applicable organization budget, cost center budget, or enterprise spending limit is exhausted. Code reviews are blocked along with other {% data variables.product.prodname_ai_credits_short %}-consuming features. See [AUTOTITLE](/copilot/concepts/billing-and-usage/organizations-and-enterprises/budgets#what-happens-when-a-user-is-blocked).

### Reviews requested with an external {% data variables.product.prodname_copilot_short %} license

An external {% data variables.product.prodname_copilot_short %} license is one that is not provided by the organization or enterprise that owns the repository, such as a personal license or a license from another enterprise. Licenses assigned by another organization in the same enterprise are not external.

Organization owners and repository administrators can optionally block reviews that people request with an external license. This setting does not stop automatic reviews configured by repository or organization rulesets. When the setting is enabled, {% data variables.product.prodname_copilot_short %} is not offered as a reviewer to people using an external license, API review requests from those people do not start a review, and automatic reviews from their personal settings do not run. In personal repositories, only the repository owner or a direct collaborator can request a review. For configuration steps, see [AUTOTITLE](/copilot/how-tos/copilot-on-github/set-up-copilot/configure-code-review#customizing-copilot-code-review).

## Model usage

{% data reusables.copilot.ccr-model-usage %}

{% data reusables.copilot.ccr-model-settings %}

## Automatic pull request reviews

By default, {% data variables.product.prodname_copilot_short %} only reviews a pull request if you assign it to the pull request. However, you can configure automatic reviews.

* **Users** can configure {% data variables.product.prodname_copilot_short %} to automatically review the pull requests they create. This is available on the {% data variables.copilot.copilot_pro_short %}, {% data variables.copilot.copilot_pro_plus_short %}, and {% data variables.copilot.copilot_max_short %} plans, and with a {% data variables.copilot.copilot_business_short %} or {% data variables.copilot.copilot_enterprise_short %} license. It is not available for {% data variables.enterprise.prodname_managed_users %}.
* **Repository owners** can configure {% data variables.product.prodname_copilot_short %} to automatically review all pull requests in the repository that are created by people with access to {% data variables.product.prodname_copilot_short %}.
* **Organization owners** can configure {% data variables.product.prodname_copilot_short %} to automatically review all pull requests in some or all of the repositories in the organization where the pull request is created by a {% data variables.product.prodname_copilot_short %} user.

{% data variables.product.prodname_copilot_short %} evaluates pull requests against two separate configurations: a user's settings and any applicable ruleset. These configurations are not hierarchical; neither inherits from or overrides the other. A pull request is reviewed automatically when at least one configuration is enabled. If both configurations are enabled on a pull request, {% data variables.product.prodname_copilot_short %} still posts only one review.

If your organization has enabled {% data variables.copilot.copilot_code-review_short %} without a {% data variables.product.prodname_copilot_short %} license, automatic reviews also apply to pull requests created by organization members without a license. This applies to repositories covered by a policy where automatic reviews are enabled. For more information, see [{% data variables.copilot.copilot_code-review_short %} without a {% data variables.product.prodname_copilot_short %} license](#copilot-code-review-without-a-copilot-license).


### Triggering an automatic pull request review

The triggers for automatic code review depend on the configuration settings.

* Basic setting:
  * When you create a pull request as an "Open" pull request.
  * The first time you switch a "Draft" pull request to "Open".
* Review new pushes:
  * Every time you push a new commit to the pull request.
* Review draft pull requests:
  * Pull requests are automatically reviewed while they are still drafts, before you switch them to "Open".

When a pull request qualifies for automatic review, **Review new pushes** and **Review draft pull requests** apply if either the author's settings or an applicable ruleset turns them on. You cannot use your own settings to turn off push or draft reviews that a ruleset has turned on.

For full instructions, see [AUTOTITLE](/copilot/how-tos/copilot-on-github/set-up-copilot/configure-code-review).

> [!NOTE]
> Unless {% data variables.product.prodname_copilot_short %} has been configured to review each push to a pull request, it will only review a pull request once. If you make changes to the pull request after it has been automatically reviewed and you want {% data variables.product.prodname_copilot_short %} to re-review it, you can request this manually. Click the {% octicon "sync" aria-label="Re-request review" %} button next to {% data variables.product.prodname_copilot_short %}'s name in the **Reviewers** menu.

## {% data variables.product.prodname_secret_protection_ai_scan %}

The **{% data variables.product.prodname_secret_protection_ai_scan %}** setting enables secret detection in {% data variables.copilot.copilot_code-review_short %}. When a review runs, the scan uses known patterns to detect credentials with recognizable formats. It also uses large language models and {% data variables.product.github %}'s purpose-built model to identify secrets without recognizable formats, such as passwords and credentials in connection strings. The scan checks added lines in pull request changes and reports findings in review comments.

{% data reusables.copilot.secret-detection-billing %} Secret detection does not require a separate plan, but you need access to {% data variables.copilot.copilot_code-review_short %}.

Once you enable the setting, secret detection runs at all review effort levels (Lite, Balanced, and Max), including when Adaptive selects the effort level. The setting remains opt in.

For enablement steps, see [AUTOTITLE](/copilot/how-tos/copilot-on-github/set-up-copilot/configure-code-review#enabling-secret-protection-ai-scan).

### Estimated secret detection consumption

The following table shows the estimated {% data variables.product.prodname_ai_credits_short %} consumption of the secret detection component of a {% data variables.copilot.copilot_code-review_short %} review. This consumption is in addition to the review consumption in [Estimated consumption](#estimated-consumption).

{% data reusables.copilot.secret-detection-code-review-estimate %}

{% data reusables.copilot.secret-detection-estimated-consumption %}

## Review effort level

{% data variables.copilot.copilot_code-review_short %} offers several review effort levels:

* **Lite**: Standard review. Provides fast, targeted feedback on common issues such as bugs, security vulnerabilities, and style inconsistencies.
* **Balanced**: Routes pull requests to a higher-reasoning model for longer analysis of complex logic, security-sensitive code, and cross-service changes (default). Balanced reviews use more {% data variables.product.prodname_ai_credits_short %}, and may consume marginally more {% data variables.product.prodname_actions %} minutes, than Lite reviews.
* **Max**: The highest-effort review. Uses multiple high-reasoning models for the most intensive review of pull requests that require the most scrutiny.

You can select **Adaptive** to let {% data variables.product.prodname_copilot_short %} choose Lite, Balanced, or Max based on the complexity and risk of your pull request. Adaptive never picks a level above the maximum review effort level set for your enterprise, organization, or repository. Unless you set a different default, the review effort level defaults to Balanced, not Adaptive.

> [!NOTE] Adaptive is currently in {% data variables.release-phases.public_preview %} and subject to change.

Alternatively, you can choose an effort level yourself:

* Use Max for high-risk or release-critical pull requests that need the most thorough review.
* Use Balanced for security-sensitive code, multi-service pull requests, or repositories with strict quality standards.
* Use Lite for routine changes where fast feedback is more important than exhaustive analysis.

Higher effort levels consume more {% data variables.product.prodname_ai_credits_short %}. On average, a review costs an estimated {% data variables.copilot.copilot_code_review_lite_average_cost %} with Lite, {% data variables.copilot.copilot_code_review_balanced_average_cost %} with Balanced, and {% data variables.copilot.copilot_code_review_max_average_cost %} with Max. For typical ranges, see [Estimated consumption](#estimated-consumption).

You can select an effort level or Adaptive when requesting a review in the pull request, under the **Reviewers** section where {% data variables.product.prodname_copilot_short %} appears as a reviewer.

You can also set an effort level or set Adaptive as the default {% data variables.product.prodname_copilot_short %} review effort in your {% data variables.copilot.copilot_code-review_short %} settings. Organization owners can set a default {% data variables.product.prodname_copilot_short %} review effort for automatic code reviews in their organization. Repository administrators can override the organization default for a specific repository.

When {% data variables.product.prodname_copilot_short %} determines which review effort to use, it checks the following options in order and uses the first one that applies:

1. A {% data variables.product.prodname_copilot_short %} review effort chosen when the review is requested
1. A {% data variables.product.prodname_copilot_short %} review effort previously used on this pull request
1. The requestor's {% data variables.product.prodname_copilot_short %} review effort. For a new pull request, the requestor is the author. When someone marks a draft ready for review, that person is the requestor.
1. A {% data variables.product.prodname_copilot_short %} review effort set for the repository
1. A {% data variables.product.prodname_copilot_short %} review effort set for the organization, or the repository owner's {% data variables.product.prodname_copilot_short %} review effort on a user-owned repository
1. A {% data variables.product.prodname_copilot_short %} review effort set for the enterprise
1. {% data variables.product.github %}'s built-in default, which is Balanced

After {% data variables.copilot.copilot_code-review_short %} reviews a pull request, the pull request overview comment shows the effort level used for each review run.

For configuration steps, see [AUTOTITLE](/copilot/how-tos/copilot-on-github/set-up-copilot/configure-code-review).

## {% data variables.product.prodname_copilot_short %} approvals

Every {% data variables.copilot.copilot_code-review_short %} includes an approval assessment in the overview comment, indicating whether {% data variables.product.prodname_copilot_short %} has determined the pull request ready to approve after reviewing it. By default, {% data variables.product.prodname_copilot_short %}'s reviews do not count toward required approvals for the pull request.

When {% data variables.product.prodname_copilot_short %} approvals are enabled in repository, organization, and enterprise settings, {% data variables.product.prodname_copilot_short %} can submit an approving review that satisfies your repository's required-approval rule the same way a teammate's approval would. If new commits are pushed after {% data variables.product.prodname_copilot_short %} approves, the approval is dismissed, and you can re-request a review.

## MCP servers and agent skills for code review

{% data variables.copilot.copilot_code-review_short %} can use repository-level agent skills and MCP servers when they are relevant to the review.

{% data variables.copilot.copilot_code-review_short %} is more likely to use skills and MCP context when your repository or pull request gives clear signals, including review-focused skill directory names, custom instructions that reference MCP context, and pull request descriptions that include identifiers referencing configured MCP servers such as issue keys or incident IDs.

### Agent skills

If your repository includes agent skills, {% data variables.copilot.copilot_code-review_short %} can automatically use relevant skills when reviewing a pull request, extending {% data variables.product.prodname_copilot_short %} beyond its built-in analysis.

{% data reusables.copilot.code-review.custom-instructions-branch %}

For setup details, see [AUTOTITLE](/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills).

### MCP servers

{% data variables.copilot.copilot_code-review_short %} can use MCP servers to pull context directly into the review from the third-party platforms and internal systems your team uses, including issue tracking, documentation, service catalogs, and incident tooling.

The {% data variables.product.github %} MCP server and Playwright MCP server are enabled by default.

You can configure MCP servers in your repository settings. Repository MCP configuration on {% data variables.product.github %} applies to both {% data variables.copilot.copilot_cloud_agent %} and {% data variables.copilot.copilot_code-review_short %}. Changes you make to repository MCP settings affect both features. For setup details, see [AUTOTITLE](/copilot/how-tos/copilot-on-github/customize-copilot/configure-mcp-servers).

{% data reusables.copilot.code-review.mcp-tools-setting %}

## Dependency scans

On {% data variables.product.prodname_dotcom_the_website %}, repository administrators and organization owners can enable scans for dependencies added or changed in pull requests. The scans are off by default.

* **Dependency vulnerabilities** checks for {% data variables.product.company_short %}-reviewed advisories in the {% data variables.product.prodname_advisory_database %}. Low-severity advisories are not reported.
* **License compliance** checks licenses against a built-in set of commonly allowed open source licenses, not your enterprise's license policy. If a ruleset with the **Require license compliance results before merging** condition applies to the pull request's base branch, this scan does not run.

The scans check supported package manager manifests, such as `package.json`, `pyproject.toml`, and `go.mod`. They can also check transitive dependencies, but only those that the pull request adds or changes in a lockfile. They do not run on lockfile-only changes. Both scans support npm, pip, Maven, NuGet, Composer, Go modules, Rust, RubyGems, and pub. The vulnerability scan also supports Erlang and Swift.

{% data variables.product.prodname_copilot_short %} reports findings as review comments on added manifest lines. If license information is unavailable, the scan does not report it as a license finding. If a scan cannot check a package, {% data variables.product.prodname_copilot_short %} might not approve the pull request.

## Excluded files

Some file types are excluded from {% data variables.copilot.copilot_code-review_short %}:

* Some dependency management files, such as Gemfile.lock
* Log files
* SVG files

If you include these file types in a pull request, {% data variables.copilot.copilot_code-review_short %} will not review the file.

For more information, see [AUTOTITLE](/copilot/reference/review-excluded-files).

## Enhancing {% data variables.product.prodname_copilot_short %}'s knowledge of a repository

The more {% data variables.product.prodname_copilot_short %} knows about the code in your repository, the tools you use, and your coding standards and practices, the more accurate and useful its reviews will become. You can enhance {% data variables.product.prodname_copilot_short %}'s knowledge of your repositories in two ways.

### Custom instructions

These are short, natural-language statements that you write and store as one or more files in a repository. If you are the owner of an organization on {% data variables.product.github %}, you can also define custom instructions in the settings for your organization. For more information, see [AUTOTITLE](/copilot/concepts/prompting-and-context/custom-instructions#about-repository-custom-instructions).

### Choosing between custom instructions, AGENTS.md, and skills

{% data variables.copilot.copilot_code-review_short %} can draw on several sources of customization, and each serves a different purpose. Use `.github/copilot-instructions.md` for repository-wide rules specific to {% data variables.product.prodname_copilot_short %}, use path-specific `*.instructions.md` files under `.github/instructions/` for rules that apply only to certain files or directories, use `AGENTS.md` for standing rules you want to share across AI tools and agents, and use skills for task-specific workflows that {% data variables.product.prodname_copilot_short %} runs on demand. The following table summarizes when to use each and how to provide rules.

| Use | `copilot-instructions.md` | Path-specific `*.instructions.md` | `AGENTS.md` | Skills |
| --- | --- | --- | --- | --- |
| Best for | Repository-wide, always-on rules for {% data variables.product.prodname_copilot_short %} | Always-on rules for specific paths, file types, or directories | Always-on rules shared across AI agents | Task-specific review workflows |
| Stored in | `.github/copilot-instructions.md` | `.github/instructions/**/*.instructions.md` | Repository root (`AGENTS.md`) | `.github/skills/...` |
| Examples | Coding standards, architecture defaults, test expectations | `content/**` writing rules, `src/**` coding conventions, language-specific guidance | Shared repository conventions that should apply beyond {% data variables.product.prodname_copilot_short %} | Reviews, releases, migrations, analysis |
| Activation | Automatic | Automatic when the changed files match the instruction scope | Automatic (read from repository root) | Automatic when relevant (e.g. review-focused skills such as `code-review`), or on demand |
| Scope | Repository-wide and {% data variables.product.prodname_copilot_short %}-specific | Repository sub-paths and {% data variables.product.prodname_copilot_short %}-specific | Cross-tool / agent-agnostic | Invoked per task |
| Rule | "{% data variables.product.prodname_copilot_short %}, always know this for this repository" | "{% data variables.product.prodname_copilot_short %}, always know this when working in these paths" | "Any agent, always know this" | "Do this when needed" |

For more information, see [AUTOTITLE](/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/add-skills) and [AUTOTITLE](/copilot/how-tos/copilot-on-github/customize-copilot/add-custom-instructions/add-repository-instructions).

### {% data variables.copilot.copilot_memory %}

When repository settings and applicable policies allow it, {% data variables.product.prodname_copilot_short %} can store useful details it has learned about a repository and use them when reviewing pull requests. {% data variables.copilot.copilot_code-review_short %} uses repository-level facts, not user-level preferences. For defaults and settings, see [AUTOTITLE](/copilot/concepts/prompting-and-context/copilot-memory#default-settings).

## Getting detailed code quality feedback across your repository

{% data variables.copilot.copilot_code-review %} reviews the changes in a pull request and suggests fixes. To add systematic feedback on the reliability and maintainability of your code, on pull requests and across your default branch, enable {% data variables.product.prodname_code_quality %}.

{% data variables.product.prodname_code_quality %} complements {% data variables.copilot.copilot_code-review_short %} by adding:

* **Rules-based  {% data variables.product.prodname_codeql %}-powered analysis** on pull requests and on your default branch.
* **Test-coverage metrics** on pull requests, so you can see whether a change maintains or reduces coverage.
* **One-click, {% data variables.product.prodname_copilot_short %}-powered fixes**, including delegating remediation to {% data variables.copilot.copilot_cloud_agent %}.
* **Optional merge gating** with rulesets, so pull requests with unresolved rules-based findings (or that miss a coverage threshold) can be blocked from merging.

For more information, see [AUTOTITLE](/code-security/concepts/code-quality/code-quality).

## Validating {% data variables.product.prodname_copilot_short %} code reviews

{% data variables.product.prodname_copilot_short %} is not guaranteed to spot all problems or issues in a pull request. Sometimes it will make mistakes. Always validate {% data variables.product.prodname_copilot_short %}'s feedback carefully. Supplement {% data variables.product.prodname_copilot_short %}'s feedback with a human review.

For more information, see [AUTOTITLE](/copilot/responsible-use/agents).

## Next steps

* [AUTOTITLE](/copilot/how-tos/copilot-on-github/set-up-copilot/configure-code-review)
