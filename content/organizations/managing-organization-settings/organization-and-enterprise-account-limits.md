---
title: Organization and enterprise account limits
intro: 'Review safeguard limits for organizations and enterprise accounts so you can plan for growth and avoid blocked changes.'
versions:
  fpt: '*'
  ghec: '*'
redirect_from:
  - /early-access/enterprise/enterprise-limits
contentType: reference
category:
  - Configure organization features
---

To help keep {% data variables.product.github %} reliable and available, safeguard limits apply to organizations, enterprise accounts, and teams.

## About safeguard limits

Each resource (such as users, teams, team members, and organizations on {% data variables.product.github %}) has a soft limit and a hard limit.

* **Soft limit**: When an account or team reaches this limit, {% data variables.product.company_short %} displays an in-product warning, sends an email notification, and records an event in the audit log. No changes are blocked.
* **Hard limit**: When an account or team reaches this limit, changes that would exceed the limit are blocked. {% data variables.product.company_short %} also displays an in-product warning, sends an email notification, and records an event in the audit log.

Reaching a hard limit does not remove or disable existing resources.

The hard limit also blocks bulk operations. For example, you cannot transfer an organization into an enterprise account if the transfer would exceed a hard limit.

## Current limits

The following safeguard limits apply.

| Resource being counted | Scope | Soft limit | Hard limit |
| --- | --- | --- | --- |
| Users | Organization | 25,000 | 50,000 |
| Teams | Organization | 25,000 | 50,000 |
| Members | Organization team | 25,000 | 50,000 |
| Organizations | Enterprise account ({% data variables.product.prodname_ghe_cloud %} only) | 500 | 1,000 |
| Users | Enterprise account ({% data variables.product.prodname_ghe_cloud %} only) | 50,000 | 100,000 |
| Enterprise teams | Enterprise account ({% data variables.product.prodname_ghe_cloud %} only) | 1,250 | 2,500 |
| Members | Enterprise team ({% data variables.product.prodname_ghe_cloud %} only) | 7,500 | 15,000 |
| Organization assignments | Enterprise team ({% data variables.product.prodname_ghe_cloud %} only) | 500 | 1,000 |
