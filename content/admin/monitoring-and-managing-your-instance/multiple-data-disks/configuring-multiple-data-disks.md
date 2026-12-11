---
title: Configuring multiple data disks
product: '{% data variables.product.prodname_ghe_server %}'
intro: You can configure additional data disks and use them to host data of different services.
versions:
  ghes: '*'
contentType: concepts
category:
  - Scale your instance
---

## Why introduce more disks to the GHES instance?

* Improved resource distribution:
  * Different services have unique disk requirements.
  * MySQL is mostly latency and IOPS sensitive.
  * Some resources (such as repositories) don't benefit as much from expensive block storage.
* Maximized VM limits:
  * A single disk is often not able to max out the limitations of an instance.
  * From a cost perspective, it is usually not feasible or worthwhile to run everything on the most expensive or fastest storage.
* Clearer separation between resource allocation and services:
  * Resources can be allocated in a targeted way, preventing critical services from being starved.
* Scaling:
  * Customers on standalone, high-availability, and cluster topologies can scale out as needed.
{% ifversion ghes > 3.19 %}
* Resiliency:
  * Isolating logs from the root disk enhances resiliency by preventing the volume of logs from flooding the root disk.
{%- endif %}

## Constraints

* Multi-data disks are supported on standalone, high availability (HA), and cluster topologies.
* On cluster topologies, we recommend using multi-data disks for MySQL only. We do not recommend migrating repositories{% ifversion ghes > 3.19 %} or logs{% endif %} to additional disks on a cluster.
* Once multiple data disks are configured in a deployment, this change cannot be undone for that deployment.
* Setting up multi-data disks and migrating data typically requires some downtime.
   * You can minimize this by configuring a replica with multi-data disks, replicating data from the primary, and then failing over to the replica.
   * If you are adding multi-data disks directly to the primary, expect a much longer downtime.
{% ifversion ghes < 3.20 %}
* It is not recommended to migrate MySQL and repositories to the same disk.
* Currently, only MySQL and repositories can be migrated to additional disks.
{%- endif %}
{% ifversion ghes > 3.19 %}
* It is not recommended to migrate MySQL, repositories, system logs, or {% data variables.product.github %} logs to the same disk. Each additional disk should only contain one migration.
* Currently, only MySQL, repositories, system logs, and {% data variables.product.github %} logs can be migrated to additional disks.
* Rebooting the {% data variables.product.prodname_ghe_server %} node is required after migrating system logs to ensure it is working on a system level. It will take some time as config apply also runs during startup of the node.
{%- endif %}

## Resource recommendations

If you add disks that are as fast or faster than your current ones, you should see improved performance. Storage devices are typically measured by IOPS (Input/Output Operations Per Second), throughput, and latency. For MySQL, we recommend using a disk with lower latency and higher IOPS than your existing data disk. For repositories, choose a disk with higher IOPS and throughput than your current data disk.{% ifversion ghes > 3.19 %} For logs, we recommend using a disk with higher IOPS and throughput than your existing data disk to handle continuous write operations from logging activities. {%- endif %}

In high availability setups, it is best to use multi-data disks on both the primary and all replicas. Mixing configurations, where the primary has multi-data disks but the replica does not, is not recommended.

In cluster setups, we recommend using multi-data disks for MySQL only. Configure the additional disk on every node that runs MySQL. Mixing configurations across nodes of the same role is not recommended.

## Setting up multiple data disks and data paths

{% ifversion mysql-multi-disk-setup %}
You can set up multiple data disks in two ways:

* **On a running instance:** Use the administrative shell to initialize additional disks and migrate MySQL, repositories, or logs. This works for standalone, high availability, and cluster topologies.
* **During initial setup, for MySQL only:** Use the {% data variables.enterprise.management_console %} to select a disk for MySQL before a new standalone instance is initialized.

{% endif %}
### Prerequisites

* We recommend taking a recent backup of your data before getting started.
* Create a test environment to try the feature.
  * We recommend testing the feature in a non-production environment before using it in production.

### Adding data disks to a running instance

In cluster topologies, repeat these steps on each node that runs MySQL, and migrate MySQL only.

1. You can perform fresh installation of GHES or use an existing GHES instance. It should have the data disk configured at `/data/user`.

1. Once `/data/user` is set up, add additional block storage devices to the instance.

   Currently, `ghe-storage-find` chooses the first block storage for setting up `/data/user` based on the alphabetical order of the block storage path. This happens on the first boot of the GHES appliance.

   To have more control over which disk is used for `/data/user`, it is better to complete the initialization process with only one disk attached initially.

1. Initialize the multi-disk setup using the new block storage devices. To initialize multi-disk support, run `ghe-storage-multi-disk init`. On every reboot, the `ghe-multi-disk.service` will automatically remount the existing data disks at the correct paths.

   ``` shell copy
   /usr/local/share/enterprise/ghe-storage-multi-disk init /dev/nvme2n1 db
   ```

   ``` shell copy
   /usr/local/share/enterprise/ghe-storage-multi-disk init /dev/nvme3n1 git
   ```

  {% ifversion ghes > 3.19 %}

   ``` shell copy
   /usr/local/share/enterprise/ghe-storage-multi-disk init /dev/nvme4n1 systemlogs
   ```

   ``` shell copy
   /usr/local/share/enterprise/ghe-storage-multi-disk init /dev/nvme5n1 githublogs
   ```

  {%- endif %}

  {% ifversion ghes < 3.20 %}
  Please note that `/dev/nvme2n1` and `/dev/nvme3n1` are example paths only. They might not match the paths on your system. Similarly, `db` and `git` are examples. You may choose different names.
  {%- endif %}
  {% ifversion ghes > 3.19 %}
  Please note that `/dev/nvme2n1`, `/dev/nvme3n1`, `/dev/nvme4n1`, and `/dev/nvme5n1` are example paths only. They might not match the paths on your system. Similarly, `db`, `git`, `systemlogs`, and `githublogs` are examples. You may choose different names.
  {%- endif %}

1. Switch to maintenance mode.

   ``` shell copy
   ghe-maintenance -s
   ```

1. Migrate your desired data paths.

   To migrate MySQL:

    ``` shell copy
    /usr/local/share/enterprise/ghe-storage-migrate-mysql db
    ```

   To migrate repositories:

    ``` shell copy
    /usr/local/share/enterprise/ghe-storage-migrate-repositories git
    ```

  {% ifversion ghes > 3.19 %}
   To migrate system logs:

    ``` shell copy
    /usr/local/share/enterprise/ghe-storage-migrate-logs systemlogs
    ```

   After migrating system logs, reboot the instance:

    ``` shell copy
    sudo reboot
    ```

   To migrate {% data variables.product.github %} logs:

    ``` shell copy
    /usr/local/share/enterprise/ghe-storage-migrate-github-logs githublogs
    ```
  {%- endif %}

1. Exit maintenance mode.

   ``` shell copy
   ghe-maintenance -u
   ```

1. Test the instance for a period of time to make sure everything works as expected.
{% ifversion ghes < 3.20 %}
1. **Only after sufficient testing**, remove `/data/user/mysql-backup` and `/data/user/repositories-backup`.
{%- endif %}
{% ifversion ghes > 3.19 %}
1. **Only after sufficient testing**, remove `/data/user/mysql-backup`, `/data/user/repositories-backup`, `/var/log-backup`, `/data/github/current/log-backup`, and `/data/github/shared/log-backup`.
{%- endif %}

   Keeping these folders during testing allows you to roll back in an emergency. After sufficient testing, you should remove those backup folders to free up space.

{% ifversion mysql-multi-disk-setup %}

### Adding a MySQL data disk during initial setup

When you set up a new instance, you can use the {% data variables.enterprise.management_console %} to store MySQL data on an additional disk. You don't need to migrate MySQL data later from the administrative shell.

This option has the following limitations:

* It applies to MySQL only. To move repositories or logs, add disks to a running instance instead.
* It's only available when you set up a new standalone instance. You can't use it on an existing instance or on a cluster node.

To use this option for a high availability replica, enable it when you set up the new instance. Then, to configure the instance as a replica, follow the procedure in [AUTOTITLE](/admin/monitoring-and-managing-your-instance/configuring-high-availability/creating-a-high-availability-replica), starting at the step where you connect to the replica appliance using SSH.

Before you begin, make sure you have:

* A new {% data variables.product.prodname_ghe_server %} instance with its root disk and primary data disk attached. See [AUTOTITLE](/admin/installing-your-enterprise-server/setting-up-a-github-enterprise-server-instance).
* An additional, blank disk for MySQL. Don't attach this disk until the procedure tells you to. For disk recommendations, see [Resource recommendations](#resource-recommendations).

1. In a browser, navigate to `https://HOSTNAME/setup`, replacing `HOSTNAME` with your instance's hostname or IP address.
{% data reusables.enterprise_installation.upload-a-license-file %}
1. Click **Set up a new instance**.
1. On the "Configure Actions and Packages" page, complete the required settings, then scroll to "MySQL multi-disk storage". You don't need to enable {% data variables.product.prodname_actions %} or {% data variables.product.prodname_registry %} to use this option.
1. Select **Enable MySQL multi-disk storage**.
1. In your cloud provider's or virtualization platform's management console, attach the additional disk to the instance. Keep the root disk and primary data disk attached.
1. Return to the {% data variables.enterprise.management_console %} and click **Detect / refresh**.
1. Review the disk selection.

   * If one eligible disk is detected, it's selected automatically.
   * If several eligible disks are detected, select the disk to use for MySQL.

   Verify that the displayed disk name, size, and identifier match the disk you attached.

   > [!WARNING]
   > {% data variables.product.prodname_ghe_server %} initializes the selected disk. Select only a blank disk, not a disk that contains data you need to keep.

1. Click **Save and Continue**. This saves your disk selection and opens the "Settings" page. The instance isn't fully configured yet.
1. On the "Settings" page, configure your instance's settings, then click **Save settings**.

{% endif %}

### Guidance for high availability configurations

The following guidance helps reduce downtime in high availability (HA) topologies. If you are using a standalone topology, we do not have similar additional guidance at this time. For cluster topologies, see [Guidance for cluster configurations](#guidance-for-cluster-configurations).

For HA topologies, the best approach is to stand up a new replica with multiple data disks configured, replicate data from the primary, and then promote the replica to primary. Migrating data to additional disks on the current primary is not recommended, as this process can lead to significant downtime.

1. Set up a new HA replica with better disks.
  {% ifversion ghes < 3.20 %}
   To plan for the data migration, use `du -sh /data/user/mysql` and `du -sh /data/user/repositories` on the primary to calculate disk space requirements for the new replica.
   {%- endif %}
   {% ifversion ghes > 3.19 %}
   To plan for the data migration, use `du -sh /data/user/mysql`, `du -sh /data/user/repositories`, `du -sh /var/log`, `du -sh /data/github/current/log`, and `du -sh /data/github/shared/log` on the primary to calculate disk space requirements for the new replica.
   {%- endif %}

1. Set up multi-disk on the new HA replica.{% ifversion mysql-multi-disk-setup %} If you only need to move MySQL, you can enable MySQL multi-disk storage when you set up the new instance. See [Adding a MySQL data disk during initial setup](#adding-a-mysql-data-disk-during-initial-setup).{% endif %}
1. Allow the HA primary to replicate to the replica.
1. Follow the failover sequence as documented in [AUTOTITLE](/admin/monitoring-and-managing-your-instance/configuring-high-availability/initiating-a-failover-to-your-replica-appliance).

While the replication process can take a long time, the advantage is that it runs in the background, so the actual disruption from maintenance mode is dramatically reduced.

### Guidance for cluster configurations

In a cluster, we recommend using multi-data disks for MySQL only. To minimize downtime, do not migrate MySQL to an additional disk on the current primary MySQL node. Instead, prepare a new node that already has its dedicated disk configured and add it to the cluster as a replica MySQL node. Only the promotion requires a maintenance window.
To minimize downtime, do not migrate MySQL to an additional disk on the current primary MySQL node directly.
Instead, prepare a new node to join the cluster as a replica MySQL node and configure the multi-data disk on it first. Then promote the new node to primary. 
Before you begin, confirm that the new node runs the same patch release as every other node in the cluster, and do not reuse a hostname that was previously assigned to a node in the cluster.

#### Phase 1: Prepare the new node

Complete these steps before the node joins the cluster. Because the node is not yet serving traffic, this phase has no impact on your cluster.

1. To calculate disk space requirements, run `du -sh /data/user/mysql` on the current primary MySQL node.

1. Provision a new node with enough space on its `/data/user` disk for the replicated MySQL data. The additional disk that you attach in Phase 3 must also have enough space for this data.

1. Configure only the IP address of the replacement node. Do not configure any other settings, or `ghe-cluster-config-apply` might not be able to reach it.

#### Phase 2: Add the node to the cluster

This phase does not require maintenance mode, and your cluster continues to serve traffic throughout.

1. Add the new node to `cluster.conf` with the `mysql-server = true` key-value pair. If {% data variables.product.prodname_actions %} is enabled in the cluster, also include the `mssql-server = true` key-value pair.

   If your cluster already has at least one MySQL replica node, you can also include the `skip-data-setup = true` key-value pair to defer database seeding. Deferring seeding allows the configuration run to finish sooner and lets you start the seed manually at a time you choose. For more information, see [AUTOTITLE](/admin/monitoring-and-managing-your-instance/configuring-clustering/deferring-database-seeding).

1. To initialize the new node, from the administrative shell of the node where you modified `cluster.conf`, run `ghe-cluster-config-init`.

1. To apply the configuration, run `ghe-cluster-config-apply`.

1. If you deferred database seeding, seed the data manually. From the new node, within a `screen` session, run the following command, replacing `PRIMARY_IP` with the IP address of the primary MySQL node.

   ```shell copy
   /usr/local/share/enterprise/ghe-mysql-repl-start PRIMARY_IP
   ```

1. Wait for MySQL replication to finish. To monitor replication from any node in the cluster, run `ghe-cluster-status -v`.

#### Phase 3: Configure multi-disk on the new node

After MySQL replication finishes, enable maintenance mode on the new replica. The rest of the cluster continues to serve traffic while you configure multi-disk and migrate MySQL on the new node. Because `ghe-storage-migrate-mysql` starts MySQL, wait until the node has joined the cluster before migrating. The migration takes longer because the node already has a copy of your data, but it is safer than migrating MySQL on the primary.

1. On the new replica, attach the additional disk for MySQL. Then set up multi-disk and migrate MySQL by following the instructions in [Adding data disks to a running instance](#adding-data-disks-to-a-running-instance).

1. Exit maintenance mode on the new replica.

1. Run `ghe-cluster-status` to confirm that the cluster is healthy.

#### Phase 4: Promote the new node

Promotion requires a maintenance window and is the only step in this procedure that causes downtime. To promote the new node to the primary MySQL node, follow the procedure in [AUTOTITLE](/admin/monitoring-and-managing-your-instance/configuring-clustering/replacing-a-cluster-node#replacing-the-primary-database-node-mysql-or-mysql-and-mssql), beginning at the step where you enable maintenance mode.

As with HA topologies, replication runs in the background, so the disruption from maintenance mode is limited to the promotion.

#### Phase 5: Replace the remaining MySQL replica nodes

After the promotion is complete and you have disabled maintenance mode, we recommend repeating this procedure for each remaining MySQL replica node, so that every MySQL node in the cluster uses a dedicated disk. Replacing the replica nodes does not require a maintenance window, because you are not promoting a new primary.

We also recommend that each replacement node run the same set of databases as the node it replaces, such as MSSQL and Redis. These databases remain in their replica state on the new nodes.

## Example: configuring additional disks

This example demonstrates the required commands and outputs for disk initialization and data migration. Specifically, `/data/user/mysql` is migrated to `/data/multi-disk/db/mysql`, and `/data/user/repositories` is migrated to `/data/multi-disk/git/repositories`.{% ifversion ghes > 3.19 %} Additionally, system logs are migrated to `/data/multi-disk/systemlogs/log`, and {% data variables.product.github %} logs are migrated to `/data/multi-disk/githublogs`.{%- endif %}

{% ifversion ghes < 3.20 %}

```shell
admin@ghe-test-primary:~$ /usr/local/share/enterprise/ghe-storage-multi-disk status
Checking system status...

admin@ghe-test-primary:~$ /usr/local/share/enterprise/ghe-storage-multi-disk info
Dumping disk status and information...

admin@ghe-test-primary:~$ /usr/local/share/enterprise/ghe-storage-multi-disk init /dev/nvme2n1 db
Starting initialization sequence for /dev/nvme2n1 at /data/multi-disk/db...

admin@ghe-test-primary:~$ /usr/local/share/enterprise/ghe-storage-multi-disk init /dev/nvme3n1 git
Starting initialization sequence for /dev/nvme3n1 at /data/multi-disk/git...

admin@ghe-test-primary:~$ /usr/local/share/enterprise/ghe-storage-migrate-mysql db
Start MySQL migration to /data/multi-disk/db...
Running checks..
Error: maintenance mode must be enabled before being able to proceed.
ERROR: Last Command: return 1 LINE: 36 ghe-storage-migrate-mysql
Script exited with exit code: 1

admin@ghe-test-primary:~$ ghe-maintenance -s

admin@ghe-test-primary:~$ /usr/local/share/enterprise/ghe-storage-migrate-mysql db
Start MySQL migration to /data/multi-disk/db...
Success: /data/user/mysql moved to /data/multi-disk/db/mysql
Script exited with exit code: 0

admin@ghe-test-primary:~$ /usr/local/share/enterprise/ghe-storage-migrate-repositories git
Start repository migration to /data/multi-disk/git...
Success: /data/user/repositories moved to /data/multi-disk/git
Script exited with exit code: 0

admin@ghe-test-primary:~$ ghe-maintenance -u

admin@ghe-test-primary:~$ /usr/local/share/enterprise/ghe-storage-multi-disk status
Checking system status...
/data/user/mysql -> /data/multi-disk/db/mysql is correctly symlinked.
Repositories migration was detected...
/data/user/repositories -> /data/multi-disk/git/repositories is correctly symlinked.

admin@ghe-test-primary:~$ /usr/local/share/enterprise/ghe-storage-multi-disk info
Dumping disk status and information...
# Multi disk configuration /data/user/multi-disk-config:
DISK_DB="lvm"
DISK_GIT="lvm"
MYSQL_MIGRATION_PATH="/data/multi-disk/db/mysql"
REPOSITORIES_MIGRATION_PATH="/data/multi-disk/git/repositories"

admin@ghe-test-primary:~$ ls /var/log/multi-disk/
ghe-storage-init-db.log  ghe-storage-init-git.log  ghe-storage-migrate-mysql.log  ghe-storage-migrate-repositories.log

```

{%- endif %}

{% ifversion ghes > 3.19 %}

```shell
admin@ghe-test-primary:~$ /usr/local/share/enterprise/ghe-storage-multi-disk status
Checking system status...

admin@ghe-test-primary:~$ /usr/local/share/enterprise/ghe-storage-multi-disk info
Dumping disk status and information...

admin@ghe-test-primary:~$ /usr/local/share/enterprise/ghe-storage-multi-disk init /dev/nvme2n1 db
Starting initialization sequence for /dev/nvme2n1 at /data/multi-disk/db...

admin@ghe-test-primary:~$ /usr/local/share/enterprise/ghe-storage-multi-disk init /dev/nvme3n1 git
Starting initialization sequence for /dev/nvme3n1 at /data/multi-disk/git...

admin@ghe-test-primary:~$ /usr/local/share/enterprise/ghe-storage-multi-disk init /dev/nvme4n1 systemlogs
Starting initialization sequence for /dev/nvme4n1 at /data/multi-disk/systemlogs...

admin@ghe-test-primary:~$ /usr/local/share/enterprise/ghe-storage-multi-disk init /dev/nvme5n1 githublogs
Starting initialization sequence for /dev/nvme5n1 at /data/multi-disk/githublogs...

admin@ghe-test-primary:~$ /usr/local/share/enterprise/ghe-storage-migrate-mysql db
Start MySQL migration to /data/multi-disk/db...
Running checks..
Error: maintenance mode must be enabled before being able to proceed.
ERROR: Last Command: return 1 LINE: 36 ghe-storage-migrate-mysql
Script exited with exit code: 1

admin@ghe-test-primary:~$ ghe-maintenance -s

admin@ghe-test-primary:~$ /usr/local/share/enterprise/ghe-storage-migrate-mysql db
Start MySQL migration to /data/multi-disk/db...
Success: /data/user/mysql moved to /data/multi-disk/db/mysql
Script exited with exit code: 0

admin@ghe-test-primary:~$ /usr/local/share/enterprise/ghe-storage-migrate-repositories git
Start repository migration to /data/multi-disk/git...
Success: /data/user/repositories moved to /data/multi-disk/git
Script exited with exit code: 0

admin@ghe-test-primary:~$ /usr/local/share/enterprise/ghe-storage-migrate-logs systemlogs
Start log migration to /data/multi-disk/systemlogs...
Success: /var/log moved to /data/multi-disk/systemlogs/log
Please restart the GitHub Enterprise instance to apply the changes.
Script exited with exit code: 0

admin@ghe-test-primary:~$ sudo reboot

admin@ghe-test-primary:~$ /usr/local/share/enterprise/ghe-storage-migrate-github-logs githublogs
Error: Config apply currently in progress. Please wait for it to finish...

# Wait for config apply to finish

admin@ghe-test-primary:~$ /usr/local/share/enterprise/ghe-storage-migrate-github-logs githublogs
Start github log migration to /data/multi-disk/githublogs...
Success:  moved to /data/multi-disk/githublogs
Script exited with exit code: 0

admin@ghe-test-primary:~$ ghe-maintenance -u

admin@ghe-test-primary:~$ /usr/local/share/enterprise/ghe-storage-multi-disk status
Checking system status...
Multi disk setup is enabled...
Potential disks are automatically mounted on startup...
# Disk check
Detected multi disk path at /data/multi-disk/db...
/data/multi-disk/db is set up correctly for multi disk use.
Detected multi disk path at /data/multi-disk/git...
/data/multi-disk/git is set up correctly for multi disk use.
Detected multi disk path at /data/multi-disk/githublogs...
/data/multi-disk/githublogs is set up correctly for multi disk use.
Detected multi disk path at /data/multi-disk/systemlogs...
/data/multi-disk/systemlogs is set up correctly for multi disk use.
# Service migration check
MySQL migration was detected...
/data/user/mysql -> /data/multi-disk/db/mysql is correctly symlinked.
Repositories migration was detected...
/data/user/repositories -> /data/multi-disk/git/repositories is correctly symlinked.
GitHub current log migration was detected...
/data/github/current/log -> /data/multi-disk/githublogs/github-current-log is correctly symlinked.
GitHub shared log migration was detected...
/data/github/shared/log -> /data/multi-disk/githublogs/github-shared-log is correctly symlinked.
Logs migration was detected...
/var/log -> /data/multi-disk/systemlogs/log is correctly symlinked.

admin@ghe-test-primary:~$ /usr/local/share/enterprise/ghe-storage-multi-disk info
Dumping disk status and information...
# Multi disk configuration /data/user/multi-disk-config:
DISK_DB="lvm"
DISK_GIT="lvm"
DISK_SYSTEMLOGS="lvm"
DISK_GITHUBLOGS="lvm"
MYSQL_MIGRATION_PATH="/data/multi-disk/db/mysql"
REPOSITORIES_MIGRATION_PATH="/data/multi-disk/git/repositories"
# Multi-disk logs path is stored in /etc/multi-disk/ghe-multi-disk-logs-mount
GHCURRENT_LOG_MIGRATION_PATH="/data/multi-disk/githublogs/github-current-log"
GHSHARED_LOG_MIGRATION_PATH="/data/multi-disk/githublogs/github-shared-log"
ENABLE_MULTI_DISK_LOGS_MOUNT=true

LOGS_MIGRATION_PATH=/data/multi-disk/systemlogs/log

admin@ghe-test-primary:~$ ls /var/log/multi-disk/
ghe-storage-init-db.log   ghe-storage-init-git.log    ghe-storage-migrate-github-logs.log   ghe-storage-migrate-mysql.log   ghe-storage-init-githublogs.log   ghe-storage-init-systemlogs.log   ghe-storage-migrate-logs.log    ghe-storage-migrate-repositories.log

```

{%- endif %}

## Hygiene checks

Both `/usr/local/share/enterprise/ghe-storage-multi-disk status` and `/usr/local/share/enterprise/ghe-storage-multi-disk info` are helpful for checking your setup.

To view the current multi-disk configuration, use:

{% ifversion ghes < 3.20 %}

```shell
$ cat /data/user/multi-disk-config
DISK_DB="lvm"
DISK_GIT="lvm"
MYSQL_MIGRATION_PATH="/data/multi-disk/db/mysql"
REPOSITORIES_MIGRATION_PATH="/data/multi-disk/git/repositories"
```

{%- endif %}
{% ifversion ghes > 3.19 %}

```shell
$ cat /data/user/multi-disk-config
DISK_DB="lvm"
DISK_GIT="lvm"
DISK_SYSTEMLOGS="lvm"
DISK_GITHUBLOGS="lvm"
MYSQL_MIGRATION_PATH="/data/multi-disk/db/mysql"
REPOSITORIES_MIGRATION_PATH="/data/multi-disk/git/repositories"
# Multi-disk logs path is stored in /etc/multi-disk/ghe-multi-disk-logs-mount
GHCURRENT_LOG_MIGRATION_PATH="/data/multi-disk/githublogs/github-current-log"
GHSHARED_LOG_MIGRATION_PATH="/data/multi-disk/githublogs/github-shared-log"

$ cat /etc/multi-disk/ghe-multi-disk-logs-mount
ENABLE_MULTI_DISK_LOGS_MOUNT=true

LOGS_MIGRATION_PATH=/data/multi-disk/systemlogs/log
```

{%- endif %}

To review multi-disk logs, including disk initialization and migration events, run:

{% ifversion ghes < 3.20 %}

```shell
$ ls -l /var/log/multi-disk/
total 56
-rw-r--r-- 1 root root  2398 Mar  3 13:22 ghe-storage-init-db.log
-rw-r--r-- 1 root root  2497 Mar  3 13:23 ghe-storage-init-git.log
-rw-r--r-- 1 root root  2201 Mar  3 13:28 ghe-storage-migrate-mysql.log
-rw-r--r-- 1 root root 37296 Mar  3 13:30 ghe-storage-migrate-repositories.log
```

{%- endif %}
{% ifversion ghes > 3.19 %}

```shell
$ ls -l /var/log/multi-disk/
total 64
-rw-r--r-- 1 root root  2115 Feb 13 16:32 ghe-storage-init-db.log
-rw-r--r-- 1 root root  2478 Feb 13 16:36 ghe-storage-init-githublogs.log
-rw-r--r-- 1 root root  2114 Feb 13 16:36 ghe-storage-init-git.log
-rw-r--r-- 1 root root  2378 Feb 13 16:36 ghe-storage-init-systemlogs.log
-rw-r--r-- 1 root root 20450 Feb 13 17:27 ghe-storage-migrate-github-logs.log
-rw-r--r-- 1 root root  1053 Feb 13 17:15 ghe-storage-migrate-logs.log
-rw-r--r-- 1 root root  2460 Feb 13 16:38 ghe-storage-migrate-mysql.log
-rw-r--r-- 1 root root 19011 Feb 13 16:42 ghe-storage-migrate-repositories.log
```

{%- endif %}

## Commands for managing multiple disks

These commands make it possible to add multiple disks and migrate specific services or folder paths to those disks. The original folder paths are maintained and kept static. Other services are unaware that anything has changed. The static folder paths are symlinked to the newly migrated paths.

The commands include:

* ghe-storage-multi-disk
  * `status`
  * `init`
  * `info`
  * `mount`
  * `start-services` (only recommended for debugging)
  * `stop-services` (only recommended for debugging)
* ghe-storage-migrate-repositories
  * Migrates `/data/user/repositories` to any disk path created using `ghe-storage-multi-disk init`.
* ghe-storage-migrate-mysql
  * Migrates `/data/user/mysql` to any disk path created using `ghe-storage-multi-disk init`.
{% ifversion ghes > 3.19 %}
* ghe-storage-migrate-logs
  * Migrates `/var/log` to any disk path created using `ghe-storage-multi-disk init`.
* ghe-storage-migrate-github-logs
  * Migrates `/data/github/current/log` and `/data/github/shared/log` to any disk path created using `ghe-storage-multi-disk init`.
{%- endif %}
