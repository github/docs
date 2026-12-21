---
title: Slow performance from processes waiting on I/O
intro: 'When processes on {% data variables.location.product_location %} are stuck waiting for input and output (I/O) from storage or the network, users experience poor performance.'
versions:
  ghes: '*'
shortTitle: Processes waiting on I/O
contentType: how-tos
category:
  - Troubleshoot your instance
---

## Symptoms

Users experience poor performance, and processes on {% data variables.location.product_location %} are regularly in the `D` state.

## Causes

The `D` state is uninterruptible sleep, usually while a process waits for disk or network I/O. If processes are regularly in this state, the most common cause is storage that is slow or at capacity. A slow network between the instance and its storage, such as a storage area network (SAN) or network-attached cloud volumes, can also cause it.

## Confirming the problem

1. SSH into the administrative shell. For more information, see [AUTOTITLE](/admin/administering-your-instance/administering-your-instance-from-the-command-line/accessing-the-administrative-shell-ssh).
1. List the processes in the `D` state.

   ```shell
   pgrep -a -r D
   ```

   Each line is a process in the `D` state, with its process ID and command line. If the command prints nothing, no processes are waiting.

   ```text
   5700 git: pack-objects  octo-org/octo-repo  [192.0.2.20 over babeld-ssh]  clone: get_object_list
   ```

1. Run the command a few more times over several minutes. A process that appears once and then clears is normal. Processes that appear regularly point to slow I/O.
1. Check whether the disks are saturated, using the disk graphs in the monitor dashboards and your storage provider's metrics. For the steps, see [Disk not saturated](/admin/upgrading-your-instance/preparing-to-upgrade/check-system-capacity-before-upgrading#disk-not-saturated). If the disks are not saturated, the delay is more likely in the network between the instance and its storage.

## Resolving the problem

With the team that manages your hypervisor, storage, network, or cloud provider, find where the slow I/O comes from, then fix it there.

* If the storage is slow or saturated, improve its throughput. We recommend a high-performance SSD with high input/output operations per second (IOPS) and low latency. For more information, see the hardware considerations for your platform in [AUTOTITLE](/admin/installing-your-enterprise-server/setting-up-a-github-enterprise-server-instance).
* If the network to the storage is slow, fix the network path between the instance and its storage.

Until you can, reduce the workloads generating the most I/O. The command lines from `pgrep` show which workloads these are. For Git operations, such as `git: pack-objects` for clones and fetches, see [AUTOTITLE](/admin/monitoring-and-managing-your-instance/monitoring-your-instance/analyze-git-traffic).

## Contacting {% data variables.contact.github_support %}

If these steps do not resolve the problem, or you are unsure about any of them, contact {% data variables.contact.github_support %} rather than continuing. For more information, see [AUTOTITLE](/support/contacting-github-support/creating-a-support-ticket).

If you have already opened a ticket, attaching a support bundle helps {% data variables.contact.github_support %} diagnose the problem faster. For more information, see [AUTOTITLE](/support/contacting-github-support/providing-data-to-github-support).

## Further reading

* [AUTOTITLE](/admin/monitoring-and-managing-your-instance/monitoring-your-instance/troubleshooting-resource-allocation-problems)
