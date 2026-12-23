---
title: Git operations delayed by Git rate limiting
intro: 'If Git rate limiting is enabled on {% data variables.location.product_location %}, pushes and pulls can be delayed without telling your users why. Unless {% data variables.product.company_short %} recommended it, disable it.'
versions:
  ghes: '*'
shortTitle: Git rate limiting delays
contentType: how-tos
category:
  - Troubleshoot your instance
---

## Symptoms

Git pushes and pulls are slow or appear stuck. Note that users will **not** see a message saying a limit applies.

## Causes

Git rate limiting is enabled. It limits concurrent Git operations for each repository network and user ID. Users can't see these limits, and Git operations are rarely the main cause of high CPU or memory use, so the limits delay work without fixing the underlying problem.

## Confirming the problem

{% data reusables.enterprise_installation.ssh-into-instance %}
1. Check whether Git rate limiting is enabled.

   ```shell
   ghe-config governor.quotas-enabled
   ```

   If the output is `true`, Git rate limiting is enabled.

## Resolving the problem

If {% data variables.contact.github_support %} recommended Git rate limiting for your instance, contact them before you disable it.

1. Enable maintenance mode. For more information, see [AUTOTITLE](/admin/administering-your-instance/configuring-maintenance-mode/enabling-and-scheduling-maintenance-mode).

   > [!WARNING]
   > Don't skip this step. A configuration run disrupts services, and maintenance mode lets your users know the instance is unavailable.

1. In the administrative shell, disable Git rate limiting.

   ```shell
   ghe-config governor.quotas-enabled false
   ```

{% data reusables.enterprise.apply-configuration %}
1. Disable maintenance mode.

You can also deselect **Enable Git Rate Limiting** in the {% data variables.enterprise.management_console %}. For more information, see [AUTOTITLE](/admin/configuring-settings/configuring-user-applications-for-your-enterprise/configuring-rate-limits#enabling-rate-limits-for-git).

## Contacting {% data variables.contact.github_support %}

If Git operations are still slow after you disable Git rate limiting, or you are unsure about any of these steps, contact {% data variables.contact.github_support %}. For more information, see [AUTOTITLE](/support/contacting-github-support/creating-a-support-ticket).

If you have already opened a ticket, attaching a support bundle helps {% data variables.contact.github_support %} diagnose the problem faster. For more information, see [AUTOTITLE](/support/contacting-github-support/providing-data-to-github-support).
