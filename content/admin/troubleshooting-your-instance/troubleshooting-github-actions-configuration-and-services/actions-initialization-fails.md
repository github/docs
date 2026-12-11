---
title: 'Configuration run fails while initializing {% data variables.product.prodname_actions %}'
intro: 'A configuration run, often during an upgrade or hotpatch, can fail at the step that installs the bundled actions. Until the configuration run succeeds, the upgrade cannot complete.'
versions:
  ghes: '*'
shortTitle: Actions initialization fails
contentType: how-tos
category:
  - Troubleshoot your instance
---

## Symptoms

A configuration run fails, usually during an upgrade or hotpatch. The configuration log, `/data/user/common/ghe-config.log`, ends with messages like these.

```text
ERROR: Initializing the Actions graph
Error while running config-apply, caught an exception: Failure: Initializing the Actions graph
```

This can happen on a standalone instance, in a high availability configuration, or in a cluster.

## Causes

{% data variables.product.prodname_ghe_server %} includes official actions, such as `actions/checkout`, that are stored as repositories on {% data variables.location.product_location %}. When an upgrade or hotpatch changes these bundled actions, the configuration run copies the new versions to every node that stores Git repositories. The step fails if it cannot update every copy, for example because:

* The service that stores Git repositories has not finished starting.
* A node is offline, or replication is stopped. When you upgrade a high availability configuration, you stop replication before you upgrade the primary.
* An earlier upgrade left the copies on different nodes out of sync.

## Confirming the problem

1. SSH into the administrative shell of the primary node. In a cluster, connect to the primary MySQL node, which is typically the node designated as `mysql-master` in the cluster configuration file. For more information, see [AUTOTITLE](/admin/administering-your-instance/administering-your-instance-from-the-command-line/accessing-the-administrative-shell-ssh) and [AUTOTITLE](/admin/monitoring-and-managing-your-instance/configuring-clustering/initializing-the-cluster#about-the-cluster-configuration-file).
1. Check that the last configuration run failed at this step.

   ```shell
   grep -m 1 "Failure: Initializing the Actions graph" /data/user/common/ghe-config.log
   ```

   If the command returns nothing, the configuration run failed for a different reason, and this article does not apply.

## Resolving the problem

First, you tell the configuration run to skip the step that installs the bundled actions, so that it can finish. Then, when every node is online, you run that step yourself.

Run every command on the node you connected to in [Confirming the problem](#confirming-the-problem).

1. Tell the configuration run to skip the step that installs the bundled actions.

   ```shell
   ghe-config app.actions.actions-repos-sha1sum "$(cat /data/ghes-actions/current/SHA1)"
   ```

1. Start the configuration run again.

   > [!WARNING]
   > A configuration run disrupts services. If maintenance mode is not already enabled, enable it first. Upgrading with an upgrade package enables it, but installing a hotpatch does not. For more information, see [AUTOTITLE](/admin/administering-your-instance/configuring-maintenance-mode/enabling-and-scheduling-maintenance-mode).

   On a standalone instance or in a high availability configuration, run:

   ```shell
   ghe-single-config-apply
   ```

   In a cluster, run:

   ```shell
   ghe-cluster-config-apply
   ```

   If the configuration run fails again, leave maintenance mode enabled and contact {% data variables.contact.github_support %}. See [Contacting {% data variables.contact.github_support %}](#contacting-github-support).

1. In a high availability configuration or a cluster, confirm that every node is online and replication is running. If you are upgrading or hotpatching, first finish the upgrade on every other node.

   * In a high availability configuration, if you are upgrading or hotpatching, upgrade each replica. Start replication if you stopped it. For more information, see [AUTOTITLE](/admin/upgrading-your-instance/performing-an-upgrade/upgrading-with-an-upgrade-package#upgrading-additional-nodes-with-an-upgrade-package) or [AUTOTITLE](/admin/upgrading-your-instance/performing-an-upgrade/upgrading-with-a-hotpatch#upgrading-additional-nodes-using-a-hotpatch).

     Then run `ghe-repl-status` on each replica. For more information, see [AUTOTITLE](/admin/administering-your-instance/administering-your-instance-from-the-command-line/command-line-utilities#ghe-repl-status).
   * In a cluster, run `ghe-cluster-status`. For more information, see [AUTOTITLE](/admin/administering-your-instance/administering-your-instance-from-the-command-line/command-line-utilities#ghe-cluster-status).

   While maintenance mode is enabled, `ghe-repl-status` can report `CRITICAL: mssql replication is down`. This is expected because maintenance mode pauses this replication. You check it again in the next step.

   Do not continue until every node is online and every other part of replication is running. The remaining steps update the copy on every node.

1. If maintenance mode is enabled, disable it. In a high availability configuration, run `ghe-repl-status` on each replica again. Confirm that it no longer reports a problem with MSSQL replication.

   > [!WARNING]
   > Until you finish the remaining steps, the bundled actions are not updated for the new release, and workflows that use them can fail. Continue with the next steps immediately.

1. Remove the setting that skips the step.

   ```shell
   ghe-config --unset 'app.actions.actions-repos-sha1sum'
   ```

1. Run the step that installs the bundled actions.

   ```shell
   /usr/local/share/enterprise/ghe-run-init-actions-graph
   ```

   If the command finishes without an error, the problem is resolved, and you can skip the remaining steps.

1. Repair the copies of the bundled actions repositories so that they match on every node.

   The repair script is available in these versions of {% data variables.product.prodname_ghe_server %}. To check your version, run `ghe-version`.

   * 3.19.5 or a later 3.19 patch release
   * 3.20.1 or a later 3.20 patch release
   * 3.21.7 or a later 3.21 patch release
   * 3.22.0 or later

   If you are running one of these versions, run the repair script.

   ```shell
   /usr/local/share/enterprise/ghe-repair-actions-graph
   ```

   On earlier patch releases, the repair script is not available. Instead, recompute the checksums of each bundled actions repository. Paste and run the whole block at once.

   ```shell
   actions_org=$(ghe-config app.actions.actions-org)
   github_org=$(ghe-config app.actions.github-org)
   echo "actions-org: ${actions_org:-NOT SET}, github-org: ${github_org:-NOT SET}"
   if [ -n "$actions_org" ] && [ -n "$github_org" ]; then
     for repo in /data/ghes-actions/current/repos/*; do
       name=$(basename "$repo")
       case "$name" in
         actions_*) org=$actions_org ;;
         github_*) org=$github_org ;;
         *) continue ;;
       esac
       spec="$org/$(echo "$name" | cut -d'_' -f2)"
       if ghe-spokesctl recompute-checksums "$spec" < /dev/null; then
         echo "$spec: done"
       else
         echo "$spec: FAILED"
       fi
     done
   fi
   ```

   If the first line of output shows `NOT SET` for either organization, the command does nothing. Do not continue. Contact {% data variables.contact.github_support %} instead.

   If any repository shows `FAILED`, run the whole block again. You can safely recompute checksums more than once. If a repository still fails, contact {% data variables.contact.github_support %}.

1. Run the step that installs the bundled actions again.

   ```shell
   /usr/local/share/enterprise/ghe-run-init-actions-graph
   ```

   If the command ends with an error, contact {% data variables.contact.github_support %}.

## Contacting {% data variables.contact.github_support %}

Contact {% data variables.contact.github_support %} rather than continuing if any of the following apply:

* The configuration run still fails after you skip the step.
* `ghe-run-init-actions-graph` still ends with an error after the repair.
* You are unsure about any of these steps.

For more information, see [AUTOTITLE](/support/contacting-github-support/creating-a-support-ticket).

Include the configuration log, `/data/user/common/ghe-config.log`, and the output of the commands you ran. Attaching a support bundle helps {% data variables.contact.github_support %} diagnose the problem faster. For more information, see [AUTOTITLE](/support/contacting-github-support/providing-data-to-github-support).

## Further reading

* [AUTOTITLE](/admin/managing-github-actions-for-your-enterprise/managing-access-to-actions-from-githubcom/about-using-actions-in-your-enterprise)
* [AUTOTITLE](/admin/upgrading-your-instance/performing-an-upgrade/upgrading-with-an-upgrade-package)
* [AUTOTITLE](/admin/upgrading-your-instance/performing-an-upgrade/upgrading-with-a-hotpatch)
