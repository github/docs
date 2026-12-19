---
title: AI Scan for a repository's backlog
shortTitle: '{% data variables.product.prodname_ai_scan_for_repositories %}'
allowTitleToDifferFromFilename: true
intro: 'Find additional security vulnerabilities across languages and manage the results in your existing {% data variables.product.prodname_code_scanning %} backlog.'
versions:
  feature: ai-scan-for-repositories
contentType: concepts
category:
  - Find and fix code vulnerabilities
---

> [!NOTE]
> {% data reusables.code-scanning.ai-scan-for-repositories-preview %}

{% data variables.product.prodname_ai_scan_for_repositories %} uses a proprietary harness and, when available, multiple models to find security vulnerabilities on your repository's default branch. It supports all languages. This extends coverage beyond {% data variables.product.prodname_codeql %}-supported languages and can find additional vulnerabilities in languages {% data variables.product.prodname_codeql %} already analyzes. You can run scans on demand or opt in to weekly scans for individual repositories.

{% ifversion ai-scan-cryptography %}

Scans can also flag weak cryptography and identify uses of classical cryptography to review before a post-quantum migration. See [Cryptography alerts](#cryptography-alerts).

{% endif %}

{% data variables.product.prodname_ai_scan_for_repositories %} adds findings to your {% data variables.product.prodname_code_scanning %} backlog alongside {% data variables.product.prodname_codeql %} alerts. You can use existing workflows to assign alerts, apply {% data variables.copilot.agentic_autofix %}, include alerts in security campaigns, and link them to issues.

## Availability

Availability depends on who owns the repository and its visibility.

{% data reusables.code-scanning.ai-scan-availability %}

You do not need a {% data variables.product.prodname_copilot %} license.

## Billing

Each scan, whether scheduled or started on demand, is separate from active-committer licensing and has two cost components:

* **{% data variables.product.prodname_code_security %} {% data variables.product.prodname_ai_credits_short %}** for the AI-based analysis.
* **{% data variables.product.prodname_actions %} minutes.** Like {% data variables.product.prodname_codeql %}, {% data variables.product.prodname_ai_scan_for_repositories %} uses {% data variables.product.prodname_actions %}, with each scan consuming {% data variables.product.prodname_actions %} minutes on {% data variables.product.prodname_dotcom %}-hosted runners. For more information, see [AUTOTITLE](/billing/concepts/product-billing/github-actions).

Usage is billed to the account responsible for the organization's billing.

{% data reusables.code-scanning.ai-scan-personal-account-billing %}

{% data reusables.code-scanning.ai-scan-billing-credits %}

{% data variables.product.prodname_ai_scan_for_repositories %} has some limits to prevent it from consuming very high amounts of budget. Detection steps are limited to 30 minutes and 150,000 {% data variables.product.prodname_ai_credits_short %}.

For more information, see [AUTOTITLE](/billing/concepts/product-billing/github-advanced-security#how-ai-feature-usage-is-billed).

## How {% data variables.product.prodname_ai_scan_for_repositories %} works

People with **write access** can start an on-demand scan. Repository administrators and security managers can turn on weekly scans for a repository after enabling {% data variables.product.prodname_ai_scan_for_repositories %}. Weekly scans are off by default.

The AI agent searches across the repository to identify files and functions to examine. It selects code for further analysis rather than reading every file in full. The agent runs within a time budget. When that budget is exhausted, it stops searching and reports its findings.

{% data variables.product.prodname_ai_scan_for_repositories %} runs independently of {% data variables.product.prodname_codeql %}. If the repository already has {% data variables.product.prodname_codeql %} alerts, {% data variables.product.prodname_ai_scan %} uses those alerts to suppress matching findings.

{% ifversion ai-scan-cryptography %}

### Cryptography alerts

> [!NOTE]
> {% data reusables.code-scanning.ai-scan-cryptography-preview %}

Scans flag selected uses of:

* **Weak cryptography** that you may need to replace or configure more securely
* **Classical cryptography** to review when planning a move to post-quantum cryptography (PQC), even if it isn't considered weak today

These detections are on by default for repositories with {% data variables.product.prodname_ai_scan_for_repositories %} enabled. Each alert points to the relevant code or configuration, explains why it was flagged, and recommends what to investigate or change.

{% endif %}

## How {% data variables.product.prodname_ai_scan %} findings appear in the code scanning backlog

When a scan finishes, its findings appear as alerts in the repository's {% data variables.product.prodname_code_scanning %} alert list, under the **Security and quality** tab, alongside alerts from {% data variables.product.prodname_codeql %}. You can filter the list by the **{% data variables.product.prodname_ai_scan %}** tool to focus on these findings.

Use the existing alert severity filters to prioritize findings for assessment. You can assign alerts, link them to issues, include them in security campaigns, or use {% data variables.copilot.agentic_autofix %} to help remediate them. See [AUTOTITLE](/code-security/how-tos/manage-security-alerts/manage-code-scanning-alerts/assess-alerts).

Merging a potential fix does not trigger a scan. To check whether a fix resolves an alert, wait for the next weekly scan if one is scheduled, or start a scan on demand.

An alert closes automatically only if the applied fix changes the exact line of code that triggered it. Otherwise, you must close the alert manually.

## Limitations

* Scans analyze the default branch only.
* Self-hosted runners are not supported.
* The agent selects which code to examine within a time budget. A scan does not exhaustively analyze every file or guarantee that it finds every vulnerability.
* Matching against existing {% data variables.product.prodname_codeql %} alerts is best effort, so duplicate alerts can occur.
* AI-generated findings can be inaccurate. Review each finding before deciding how to address it.

For guidance on using AI-powered security features responsibly, see [AUTOTITLE](/code-security/responsible-use/security-and-quality-ai-features).

## Supported languages

{% data variables.product.prodname_ai_scan_for_repositories %} supports all languages, including languages already supported by {% data variables.product.prodname_codeql %}. Use it alongside {% data variables.product.prodname_codeql %} to find additional vulnerabilities, or to extend scanning coverage to languages that {% data variables.product.prodname_codeql %} does not support.

## Enabling {% data variables.product.prodname_ai_scan_for_repositories %}

> [!NOTE]
> {% data reusables.code-scanning.ai-scan-model-policies %}

Before enabling {% data variables.product.prodname_ai_scan_for_repositories %}, confirm repository eligibility, review the billing account's included {% data variables.product.prodname_ai_credits_short %}, and configure budgets for metered usage.

* **Enterprise**: Enterprise owners can allow or prevent organizations from enabling {% data variables.product.prodname_ai_scan_for_repositories %}. This policy controls both {% data variables.product.prodname_ai_scan %} on pull requests and {% data variables.product.prodname_ai_scan %} for a repository's backlog. The policy is set to "Not allowed" by default. Allowing {% data variables.product.prodname_ai_scan %} does not enable it automatically. See [AUTOTITLE](/enterprise-cloud@latest/admin/enforcing-policies/enforcing-policies-for-your-enterprise/enforcing-policies-for-code-security-and-analysis-for-your-enterprise#enforcing-a-policy-to-manage-ai-scan-in-your-enterprises-repositories).
* **Organization**: Organization owners and security managers can enable {% data variables.product.prodname_ai_scan_for_repositories %} for eligible repositories. Repositories inherit the organization setting. After enabling the setting, you can start one-off scans of up to 20 repositories. See [AUTOTITLE](/code-security/how-tos/secure-at-scale/configure-organization-security/establish-complete-coverage/configure-global-settings#enabling-ai-scan-for-repositories).
* **Organization-owned repository**: People with admin access to the repository can opt out when the organization has enabled {% data variables.product.prodname_ai_scan %}. They cannot opt in when the organization setting is disabled. To disable the feature, go to the repository's "Settings" page, under "{% data variables.product.prodname_AS %}", then under "{% data variables.product.UI_code_security_scanning %}", toggle off **{% data variables.product.prodname_ai_scan_for_repositories %}**.

### Managing {% data variables.product.prodname_ai_scan_for_repositories %} with the REST API

You can use the REST API to read and update the {% data variables.product.prodname_ai_scan_for_repositories %} setting for an organization or a repository. Set the `repository_scan` property to `enabled` or `disabled`. The API follows the same rules as the settings page:

* Enabling the setting for an organization enables {% data variables.product.prodname_ai_scan_for_repositories %} for its eligible repositories. Repository administrators can opt out.
* If the organization setting is disabled, you cannot enable the setting for a repository in that organization.
* If your enterprise policy does not allow {% data variables.product.prodname_ai_scan %}, requests to enable the setting fail with a `422` response.

You can update `repository_scan` and `pr_scan` ({% data variables.product.prodname_ai_scan_for_pull_requests %}) in the same request. If either change cannot be applied, the request fails and neither setting changes.

For a repository, you can also set `scheduled_repository_scan` to `enabled` or `disabled` to turn weekly scans on or off. There is no organization-level setting for weekly scans.

Enabling the setting does not start a scan.

For more information, see [AUTOTITLE](/rest/code-scanning/code-scanning#update-the-ai-scan-setting-for-an-organization) and [AUTOTITLE](/rest/code-scanning/code-scanning#update-ai-scan-enablement-for-a-repository).

## Next steps

To schedule weekly scans, start a scan on demand, or manage the resulting alerts, see [AUTOTITLE](/code-security/how-tos/manage-security-alerts/manage-code-scanning-alerts/viewing-and-managing-ai-scan-alerts).
