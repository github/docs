---
title: Creating a new organization from scratch
intro: Create an organization to apply fine-grained access permissions to repositories.
versions:
  fpt: '*'
  ghes: '*'
  ghec: '*'
redirect_from:
  - /articles/creating-a-new-organization-from-scratch
  - /admin/user-management/creating-organizations
  - /github/setting-up-and-managing-organizations-and-teams/creating-a-new-organization-from-scratch
shortTitle: Create new organization
category:
  - Set up your organization
---

When you create a new organization from scratch, it doesn't have any repositories associated with it. For more information on adding repositories to your organization, see [AUTOTITLE](/repositories/creating-and-managing-repositories/creating-a-new-repository) and [AUTOTITLE](/repositories/creating-and-managing-repositories/transferring-a-repository).

{% data reusables.user-settings.access_settings %}
{% data reusables.user-settings.organizations %}
{% data reusables.organizations.new-organization %}
1. Follow the prompts to create your organization. {% ifversion fpt or ghec %}For more information about the plans available for your team, see [AUTOTITLE](/get-started/learning-about-github/githubs-plans).{% endif %}

## Further reading

* [AUTOTITLE](/account-and-profile/reference/reserved-usernames-and-organization-names)
{%- ifversion fpt or ghec %}
* [AUTOTITLE](/billing/how-tos/set-up-payment/manage-payment-info){% endif %}
* [AUTOTITLE](/organizations/collaborating-with-groups-in-organizations/about-organizations)
{%- ifversion ghes < 3.21 %}* [AUTOTITLE](/account-and-profile/how-tos/account-management/converting-a-user-into-an-organization){%- endif %}
