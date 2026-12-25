---
title: Reserved usernames and organization names
shortTitle: Reserved names
intro: Learn why a name can be unavailable even if no user or organization appears to be using it.
permissions: '{% ifversion ghes %}Enterprise owners{% endif %}'
versions:
  fpt: '*'
  ghec: '*'
  ghes: '*'
redirect_from:
  - /admin/managing-accounts-and-repositories/managing-users-in-your-enterprise/about-reserved-usernames-for-github-enterprise-server
contentType: reference
category:
  - Set up your account
---

{% ifversion ghes %}

<a name="about-reserved-usernames"></a>

{% endif %}

## About reserved names

{% data variables.product.github %} reserves some names for internal use.

{% ifversion ghes %}

You can't assign reserved names to users or organizations on your instance. For example, the following names are reserved:

* `admin`
* `enterprise`
* `login`
* `staff`
* `support`

{% elsif fpt or ghec %}

On {% data variables.product.prodname_dotcom_the_website %}, you can't use a reserved name when you choose or change a personal account username, or when you create or rename an organization. For example, `admin` and `support` are reserved. The set of reserved names can change.

{% ifversion ghec %}

On {% data variables.enterprise.data_residency_site %}, you can't use a reserved name when you create or rename an organization. The names you can use may differ from those on {% data variables.product.prodname_dotcom_the_website %}.

When you provision a {% data variables.enterprise.prodname_managed_user %}, {% data variables.product.github %} normalizes the SCIM `userName` value from your identity provider and checks the resulting username against its reserved names. On {% data variables.product.prodname_dotcom_the_website %}, the check uses the normalized username with your enterprise's shortcode appended. On {% data variables.enterprise.data_residency_site %}, the check uses the normalized username without the hidden shortcode.

{% endif %}

{% endif %}

## What to do if a name is unavailable

You'll need to select a new username.

{% ifversion fpt or ghec %}

> [!NOTE]
> On {% data variables.product.prodname_dotcom_the_website %}, some keywords are also restricted **within** personal account usernames and organization names. If an error says your proposed name contains a reserved keyword, choose a name that doesn't contain that keyword at all. Adding a prefix or suffix doesn't resolve the issue.

{% endif %}

{% ifversion ghes %}

If your instance generates the username from an external identity, work with your administrator to change the value used to generate it. Then retry sign-in or provisioning, depending on how the account is created. For more information, see [AUTOTITLE](/admin/managing-iam/iam-configuration-reference/username-considerations-for-external-authentication).

## Viewing reserved username

Site administrators can view a full list of reserved usernames for {% data variables.location.product_location %}.

1. In the upper-right corner of any page, click {% octicon "rocket" aria-label="Site admin" %}.
1. In the left sidebar, click **Reserved logins**.

{% endif %}
{% ifversion ghec %}

When provisioning a {% data variables.enterprise.prodname_managed_user %}, change the SCIM `userName` value your identity provider sends so it normalizes to a different username, then retry provisioning. For help with the error on {% data variables.enterprise.data_residency_site %}, see [AUTOTITLE](/admin/managing-iam/iam-configuration-reference/username-considerations-for-external-authentication#resolving-a-reserved-username-on-ghecom).

{% endif %}
