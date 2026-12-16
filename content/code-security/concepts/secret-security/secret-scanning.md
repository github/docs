---
title: Secret scanning
intro: Prevent fraudulent use of your secrets by automatically detecting exposed credentials before they can be exploited.
redirect_from:
  - /github/administering-a-repository/about-token-scanning
  - /articles/about-token-scanning
  - /articles/about-token-scanning-for-private-repositories
  - /github/administering-a-repository/about-secret-scanning
  - /code-security/secret-security/about-secret-scanning
  - /code-security/secret-scanning/about-secret-scanning
  - /code-security/secret-scanning/introduction/about-secret-scanning
  - /code-security/concepts/secret-security/about-secret-scanning
versions:
  fpt: '*'
  ghes: '*'
  ghec: '*'
shortTitle: Secret scanning
contentType: concepts
docsTeamMetrics:
  - secret-protection
category:
  - Protect your secrets
---

When credentials like API keys and passwords are committed to repositories as hardcoded secrets, they become targets for unauthorized access. {% data variables.product.prodname_secret_scanning_caps %} automatically detects credential leaks so you can secure them before they're exploited.

> [!TIP]
> At any time, you can run a free assessment of your organization's code for leaked secrets. 
>
> To generate a report, open {% data reusables.security-overview.navigate-to-risk-assessment %}.

## How secret scanning protects your code

{% data variables.product.prodname_secret_scanning_caps %} scans your entire Git history on all branches of your repository for hardcoded credentials, including API keys, passwords, tokens, and other known secret types. This helps you identify secret sprawl, the uncontrolled proliferation of credentials across repositories, before it becomes a security risk. {% data variables.product.github %} also periodically rescans repositories when new secret types are added.

{% data variables.product.github %} also automatically scans:

{% data reusables.secret-scanning.what-is-scanned %}

{% ifversion secret-scanning-actions-logs %}

### Secrets detected in {% data variables.product.prodname_actions %} workflow logs

{% data variables.product.prodname_actions %} workflow log scanning is opt-in. It stays off unless an enterprise owner enables the "Secret scanning for Actions workflow logs" policy, which applies to all repositories in the enterprise. For more information, see [AUTOTITLE](/admin/enforcing-policies/enforcing-policies-for-your-enterprise/enforcing-policies-for-code-security-and-analysis-for-your-enterprise#enforcing-a-policy-for-secret-scanning-in-github-actions-workflow-logs).

Once enabled, {% data variables.product.github %} scans the logs of each new workflow run after the run completes, for repositories where {% data variables.product.prodname_secret_scanning %} is enabled. Logs from past workflow runs aren't scanned.

For {% data variables.product.prodname_actions %} workflow logs, {% data variables.product.prodname_secret_scanning %} only detects provider patterns. It doesn't detect generic patterns, custom patterns, {% data variables.secret-scanning.ai-detected-secrets %}, or values that {% data variables.product.prodname_actions %} masks in the log.

In private and internal repositories, {% data variables.product.prodname_secret_scanning %} creates up to 10 alerts for each secret type in each workflow. Closed alerts count toward this limit. The limit doesn't apply to public repositories.

To review alerts for secrets in {% data variables.product.prodname_actions %} workflow logs, check the repository's {% data variables.product.prodname_secret_scanning %} alerts. To show only these alerts, filter by `location:actions-logs`. For more information, see [AUTOTITLE](/code-security/how-tos/manage-security-alerts/manage-secret-scanning-alerts/viewing-alerts#filtering-alerts).

A single alert may reference multiple locations if the same secret appeared across several workflow runs or jobs. For each location, the alert links to the workflow file where the secret originated and the log line where the secret was printed. The alert does not include an inline preview of the log content.

{% endif %}

### {% data variables.product.prodname_secret_scanning_caps %} alerts and remediation

When {% data variables.product.prodname_secret_scanning %} detects a credential leak, {% data variables.product.github %} generates an alert on your repository's **{% data variables.product.prodname_security_and_quality_tab %}** tab with details about the exposed credential.

When you receive an alert, rotate the affected credential immediately to prevent unauthorized access. While you can also remove secrets from your Git history, this is time-intensive and often unnecessary if you've already revoked the credential.

{% ifversion fpt or ghec %}

### Partner integration

{% data variables.product.company_short %} partners with a large variety of service providers to validate detected secrets. When a partner secret is detected, we notify the provider so they can take action, such as revoking the credential. Partner secrets are reported directly to the provider and aren't displayed in your repository alerts. For more information, see [AUTOTITLE](/code-security/tutorials/secret-scanning-partner-program).

{% endif %}

## Customizability

Beyond the default detection of partner and provider secrets, you can expand and customize {% data variables.product.prodname_secret_scanning %} to fit your needs.

* **Generic patterns.** Expand detection to secrets that aren't tied to a specific service provider, such as private keys, connection strings, and generic API keys.
* **Custom patterns.** Define your own regular expressions to detect organization-specific secrets that aren't covered by default patterns.
{% ifversion secret-scanning-validity-check-partner-patterns %}
* **Validity checks.** Prioritize remediation by checking whether detected secrets are still active.
{% endif %}
{% ifversion secret-scanning-ai-generic-secret-detection %}
* **{% data variables.secret-scanning.ai-detected-secrets-caps %}.** Use AI to detect unstructured secrets like passwords.{% ifversion ghes %} On {% data variables.product.prodname_ghe_server %}, classification runs locally on your appliance, so it works in air-gapped and network-isolated environments.{% endif %}
{% endif %}
{% ifversion secret-scanning-custom-pattern-ai-generated %}
* **AI-generated regular expressions.** Use AI to generate regular expressions for custom patterns.
{% endif %}

{% ifversion secret-scanning-validity-check-partner-patterns %}

### About validity checks

Validity checks help you prioritize which secrets to remediate first by verifying whether a detected secret is still active. When you enable validity checks, {% data variables.product.prodname_secret_scanning %} may contact the secret's issuing service to determine if the credential has been revoked. For more information, see [AUTOTITLE](/code-security/concepts/secret-security/validity-checks).

{% endif %}

## How can I access this feature?

{% data reusables.gated-features.secret-scanning %}

{% ifversion secret-scanning-public-monitoring %}

## Public monitoring

In addition to scanning repositories your enterprise owns, you can enable public monitoring to detect secrets leaked by your enterprise members in public repositories across {% data variables.product.github %}. This extends {% data variables.product.prodname_secret_scanning %} beyond the repositories your enterprise owns to follow your members' activity across the platform. See [AUTOTITLE](/code-security/concepts/secret-security/public-monitoring).

{% endif %}
