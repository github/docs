---
title: Memory too low for the number of CPUs
intro: 'If {% data variables.location.product_location %} has too little memory for its number of CPUs, services can run out of memory, causing performance problems or outages.'
versions:
  ghes: '*'
shortTitle: Memory too low for CPUs
contentType: how-tos
category:
  - Troubleshoot your instance
---

## Symptoms

* Services are stopped because the instance ran out of memory.
* Performance problems or outages because workers are saturated.
* If {% data variables.product.prodname_actions %} is enabled, MSSQL fails to start or to process large transaction logs.

## Causes

{% data variables.product.prodname_ghe_server %} assigns workers to services based on total memory and CPUs. With too little memory for the number of CPUs, it provisions more workers than the memory can support.

{% data reusables.enterprise_installation.increasing-cpus-req %}

## Confirming the problem

1. SSH into the administrative shell. For more information, see [AUTOTITLE](/admin/administering-your-instance/administering-your-instance-from-the-command-line/accessing-the-administrative-shell-ssh).
1. Check the number of CPUs and the amount of memory in the hardware line of the output.

   ```shell
   ghe-motd
   ```

   The memory figure is rounded down. For exact figures, check the virtual machine in your hypervisor or cloud provider.

1. If the instance has 16 CPUs or fewer and less than 6.5 GB of memory for each CPU, it's affected. With more than 16 CPUs, check memory usage instead. For more information, see [AUTOTITLE](/admin/monitoring-and-managing-your-instance/monitoring-your-instance/troubleshooting-resource-allocation-problems#high-memory-usage).

## Resolving the problem

Add memory, or remove CPUs if the instance will still meet the [minimum recommended requirements](/admin/installing-your-enterprise-server/setting-up-a-github-enterprise-server-instance/installing-github-enterprise-server-on-vmware#minimum-recommended-requirements).

> [!WARNING]
> You can't change CPU or memory while the instance is running. Powering it off makes it unavailable to your users, so schedule a maintenance window and enable maintenance mode first.

1. Follow the steps for your platform in [AUTOTITLE](/admin/monitoring-and-managing-your-instance/updating-the-virtual-machine-and-physical-resources/increasing-cpu-or-memory-resources). The same steps apply if you're removing CPUs.
1. After the instance restarts, run `ghe-motd` again to confirm the new figures.

## Preventing recurrence

When you add CPUs, add 6.5 GB of memory for each one, up to 16 CPUs. Beyond 16, monitor memory usage instead. For more information, see [AUTOTITLE](/admin/monitoring-and-managing-your-instance/monitoring-your-instance/recommended-alert-thresholds#monitoring-memory-usage).

## Contacting {% data variables.contact.github_support %}

If these steps do not resolve the problem, or you are unsure about any of them, contact {% data variables.contact.github_support %} rather than continuing. For more information, see [AUTOTITLE](/support/contacting-github-support/creating-a-support-ticket).

If you have already opened a ticket, attaching a support bundle helps {% data variables.contact.github_support %} diagnose the problem faster. For more information, see [AUTOTITLE](/support/contacting-github-support/providing-data-to-github-support).

## Further reading

* [AUTOTITLE](/admin/monitoring-and-managing-your-instance/monitoring-your-instance/troubleshooting-resource-allocation-problems)
* [AUTOTITLE](/admin/installing-your-enterprise-server/setting-up-a-github-enterprise-server-instance)
