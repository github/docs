---
title: Interpreting secret risk assessment results
shortTitle: Interpret secret risk assessment
intro: Understand the results from your {% data variables.product.prodname_secret_risk_assessment %} and prioritize leak remediation.
permissions: Organization owners, security managers, and users with the **admin** role
allowTitleToDifferFromFilename: true
versions:
  fpt: '*'
  ghec: '*'
  ghes: '*'
contentType: tutorials
docsTeamMetrics:
  - secret-protection
redirect_from:
  - /code-security/securing-your-organization/understanding-your-organizations-exposure-to-leaked-secrets/interpreting-secret-risk-assessment-results
  - /code-security/tutorials/secure-your-organization/interpreting-secret-risk-assessment-results
category:
  - Secure at scale
---

## Introduction

In this tutorial, you'll interpret your secret risk assessment results, and learn how to:

* Understand risk metrics on the dashboard
* Identify high-risk secret leaks
* Prioritize secrets for remediation

## Prerequisites

You must generate a {% data variables.product.prodname_secret_risk_assessment %} report and wait for the scan to complete. See [AUTOTITLE](/code-security/how-tos/secure-at-scale/configure-organization-security/configure-specific-tools/assess-your-secret-risk).

## Step 1: Understand your dashboard metrics

Once your assessment completes, review the key metrics at the top of the dashboard:

* **Total secrets**: Total number of secret leaks found across your organization
* **Public leaks**: Distinct secrets found in your organization's **public** repositories
{%- ifversion secret-scanning-public-monitoring %}
* **Enterprise public leaks**: Number of open public monitoring alerts for secrets leaked in public repositories and attributed to your organization's enterprise
{%- endif %}
* **Preventable leaks**: Leaks that push protection could have prevented

{% ifversion secret-scanning-public-monitoring %}

To see **Enterprise public leaks** in an organization's assessment, you must be an enterprise owner, an enterprise security manager, or a user with permission to manage enterprise security products. The count is for the whole enterprise, not just the organization you're viewing.

If your enterprise doesn't use {% data variables.enterprise.data_residency %}, you can preview the count before purchasing {% data variables.product.prodname_GH_secret_protection %}. If your enterprise uses {% data variables.enterprise.data_residency %}, you can't preview the count before purchase. Your tenant doesn't receive public monitoring alerts until you enable public monitoring.

To view and manage individual alerts, your enterprise must meet the licensing requirements and enable public monitoring. See [AUTOTITLE](/code-security/how-tos/secure-at-scale/configure-enterprise-security/manage-your-coverage/enabling-public-monitoring-for-your-enterprise).

{% endif %}

The metrics also show how many secrets were found in **protected** repositories, where {% data variables.product.prodname_GH_secret_protection %} is enabled, and **unprotected** repositories, where it is not. Use this breakdown to understand risk outside your existing coverage.

Use **Public leaks** to prioritize secrets exposed in your organization's public repositories. Review leaks in non-public repositories too: those secrets can still pose a risk if someone gains unauthorized access or a repository is made public.

## Step 2: Understand secret categories

Look at the **Secret categories** section to understand **what types of secrets** were leaked.

* **Provider patterns**: Specific secret formats for known services (AWS, Azure, {% data variables.product.github %} tokens)
* **Generic patterns**: Generic secret formats like private keys, API keys, passwords

Provider patterns are often easier to identify and revoke because you know exactly which service they belong to. Generic patterns may require more investigation.

## Step 3: Identify how many repositories are affected

Check the **Repositories with leaks** metric, which shows how many of your repositories contain secret leaks.

If a **high percentage** of repositories contain leaks, this may indicate:
* A widespread culture issue around secret management
* A need for organization-wide training
* Missing guardrails like push protection, which blocks secrets before they are committed

If only a **few** repositories contain leaks, you can:
* Focus remediation efforts on specific teams
* Use the leak information to determine which repositories are high-risk areas

## Step 4: Review leaked secrets by type

Scroll to the bottom to see the detailed **Secret type** table, which includes:

* **Secret type**: The specific kind of secret
* **Distinct repositories**: How many different repositories contain this type
* **Secrets found**: Total count of this secret type across all repositories

The table sorts by highest count automatically, helping you identify the greatest risks.

If you see **many secrets of the same type** (for example, multiple AWS keys), this indicates:
* Developers may not be using environment variables
* Missing documentation on secret management

## Step 5: Prioritize remediation and related actions

Now that you understand the metrics, prioritize remediation based on risk.

The highest priority secrets are **leaked provider patterns in public repositories**, because they are:

* Accessible to anyone on the internet
* Often easier to identify and revoke, since you know which service they belong to

Next, you can address secrets that present lower risk or require more extensive efforts to remediate. These can be:

* **Generic patterns in public repositories**, which may require investigation to identify the service or system they belong to
* **Private repository leaks**, that represent a lower immediate risk but should still be addressed

Finally, look for the following indicators, which may require additional prevention efforts beyond leak remediation:

* **Many repositories with leaks**: Indicates need for organization-wide training and improved security awareness
* **Repeated secret types**: Suggests specific workflows or teams need targeted intervention
* **Common secret categories**: May point to particular CI/CD processes requiring security improvements

{% data reusables.security.start-ghas-trial %}
