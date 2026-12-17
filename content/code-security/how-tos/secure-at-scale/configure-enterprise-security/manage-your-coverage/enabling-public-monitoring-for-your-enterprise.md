---
title: Enabling public monitoring for your enterprise
shortTitle: Enable public monitoring
intro: 'Start detecting secrets your enterprise members leak in public repositories outside your enterprise''s boundaries.'
versions:
  feature: secret-scanning-public-monitoring
permissions: Enterprise owners, enterprise security managers, and users with permission to manage enterprise security products can enable public monitoring for their enterprise.
contentType: how-tos
docsTeamMetrics:
  - secret-protection
category:
  - Secure at scale
---

## Prerequisites

Before enabling public monitoring, ensure your enterprise has one of the following:

{% data reusables.secret-scanning.public-monitoring-license-requirements %}

If your enterprise uses {% data variables.enterprise.data_residency %}, we strongly recommend configuring at least one verified domain. Verified domain matching is the only way public monitoring can attribute secrets to your enterprise. See [AUTOTITLE](/admin/configuring-settings/configuring-user-applications-for-your-enterprise/verifying-or-approving-a-domain-for-your-enterprise).

> [!NOTE]
> A verified domain isn't required to enable public monitoring. For enterprises not using {% data variables.enterprise.data_residency %}, configuring one is optional, but it provides full attribution coverage. See [AUTOTITLE](/code-security/concepts/secret-security/public-monitoring#attribution-methods).

## Enabling public monitoring

{% data reusables.enterprise-accounts.access-enterprise %}
{% data reusables.enterprise-accounts.settings-tab %}
{% data reusables.enterprise-accounts.advanced-security-tab %}
1. Under "Additional Settings," toggle **Public monitoring**.
