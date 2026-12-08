---
title: Recovering from the MSSQL CU28 update
shortTitle: Recover from MSSQL CU28
intro: Check whether your instance is affected by the MSSQL CU28 update and follow the recovery path for your deployment.
versions:
  feature: mssql-cu28-recovery
contentType: how-tos
category:
  - Back up and upgrade your instance
---

## About the withdrawn releases

{% data variables.product.prodname_ghe_server %} 3.19.18, 3.20.14, 3.21.12, and 3.22.7 included the Microsoft SQL Server (MSSQL) container image `2022-CU28-ubuntu-22.04`. A defect in this image can make MSSQL unusable in a high availability (HA) configuration. This can cause `ghe-config-apply` to fail and prevent an upgrade from completing.

Microsoft withdrew the container image. {% data variables.product.company_short %} withdrew the affected patch releases and published replacement patches without the MSSQL CU28 update.

| Withdrawn release | Replacement patch release |
| --- | --- |
| 3.19.18 | 3.19.19 |
| 3.20.14 | 3.20.15 |
| 3.21.12 | 3.21.13 |
| 3.22.7 | 3.22.8 |

If you have not installed any of the withdrawn releases, install the corresponding replacement patch or a later release instead. You do not need to perform the MSSQL image recovery procedure.

## Recovering an instance that installed a withdrawn release

If you installed a withdrawn release, we recommend restoring to the previous MSSQL image before upgrading {% data variables.product.prodname_ghe_server %}. If you have already upgraded from the withdrawn hotpatch to the next one, restore the previous MSSQL image if the running MSSQL image is `2022-CU28-ubuntu-22.04`.

This requirement applies to both standalone instances and HA configurations. Restore the image even if a standalone instance appears to be operating normally.

### Checking the running MSSQL image

Check the running image even if you have already installed a replacement patch. Installing the replacement patch does not confirm that your instance has stopped using MSSQL CU28.

1. Connect to the administrative shell. See [AUTOTITLE](/admin/administering-your-instance/administering-your-instance-from-the-command-line/accessing-the-administrative-shell-ssh).
1. To check the running MSSQL image on the node, run:

   ```shell
   docker ps | grep mssql || echo 'not running here'
   ```

1. For an HA configuration, check all nodes:

   ```shell
   ghe-cluster-each \
     "docker ps | grep mssql || echo 'not running here'"
   ```

   If `ghe-cluster-each` is unavailable because the instance is unhealthy, connect to each node individually and run the single-node command.

1. Find the MSSQL image tag in the output, such as `mssql:2022-CU28-ubuntu-22.04`. If any node is running this image, follow the steps in [Restoring the previous MSSQL image](#restoring-the-previous-mssql-image).

### Restoring the previous MSSQL image

Choose the MSSQL image for the {% data variables.product.prodname_ghe_server %} feature release currently installed. Do not choose the image based on the release you upgraded from.

| Current feature release | MSSQL image to restore |
| --- | --- |
| 3.19 | `2022-CU17-ubuntu-22.04` |
| 3.20 | `2022-CU17-ubuntu-22.04` |
| 3.21 | `2022-CU23-ubuntu-22.04` |
| 3.22 | `2022-CU23-ubuntu-22.04` |

If your instance can access the internet, use the following script to pull the selected image from Microsoft's container registry and stage it on the appliance. The script backs up the current MSSQL image files before changing the image tag.

1. Select the image tag from the table above for your current feature release.
1. Copy the script below into a file named `ghe-swap-mssql-image-online.sh`, then copy the file to every node that runs an MSSQL server.
1. On each node, run the script as root with the selected tag. Replace `IMAGE-TAG` with the tag for your feature release:

   ```shell
   sudo bash ./ghe-swap-mssql-image-online.sh IMAGE-TAG
   ```

   The script saves a backup of the current MSSQL image files under `/data/user/mssql-image-backup/`.

   {% raw %}

   ```bash
   #!/bin/bash
   #/ Usage: sudo ghe-swap-mssql-image-online.sh [tag]
   #/ Pull an MSSQL image from MCR directly on this node and stage it for GHES.
   #/ Run on every mssql-server node, then run config apply.
   set -euo pipefail

   die() { echo "ERROR: $*" >&2; exit 1; }

   [ "$(id -u)" -eq 0 ] || die "run with sudo"
   tag="${1:-}"
   [ -n "$tag" ] || die "image tag is required, e.g. $0 2022-CU23-ubuntu-22.04"
   [[ "$tag" =~ ^[A-Za-z0-9_.-]+$ ]] || die "invalid tag: $tag"

   src="mcr.microsoft.com/mssql/server:$tag"
   images_dir=/data/docker-images
   tags_dir=/data/docker-image-tags
   backup="/data/user/mssql-image-backup/$(date -u +%Y%m%dT%H%M%SZ)"

   echo "Pulling $src"
   docker pull --platform linux/amd64 "$src"
   docker tag "$src" "mssql:$tag"
   id=$(docker image inspect --format '{{.Id}}' "mssql:$tag")
   digest=$(docker image inspect --format '{{index .RepoDigests 0}}' "$src")
   dest="$images_dir/mssql:$tag#$id.tar"

   echo "Backing up current MSSQL image files to $backup"
   mkdir -p "$backup"
   for f in "$tags_dir"/mssql_image_tag "$tags_dir"/mssql_image_id "$images_dir"/mssql:*.tar; do
     [ -f "$f" ] || continue
     [ "$f" = "$dest" ] && continue
     cp -a "$f" "$backup"/
   done

   logger -t ghe-swap-mssql-image "Switching mssql image to mssql:$tag ($id, $digest); backup in $backup"

   # Save only the mssql:<tag> reference; keeps a tar so ghe-docker-load-images --repair works.
   echo "Saving $dest"
   docker save "mssql:$tag" -o "$dest.tmp"
   mv -f "$dest.tmp" "$dest"

   echo "$tag" > "$tags_dir/mssql_image_tag"
   echo "$id" > "$tags_dir/mssql_image_id"

   # Untag the MCR reference so ghe-docker-load-images doesn't try to remove it.
   docker image rm "$src" || echo "WARNING: could not untag $src; check: docker ps -a --no-trunc | grep mssql" >&2

   echo
   echo "Done on $(hostname). mssql:$tag id=$id source=$digest"
   echo "Repeat on every mssql-server node, then run config apply:"
   echo "  single node / HA: ghe-config-apply (primary, then replica)"
   echo "  cluster:          ghe-cluster-config-apply (from the primary)"
   echo "Rollback: copy files from $backup back into $tags_dir and $images_dir, then config apply."
   ```

   {% endraw %}

1. After running the script on all affected nodes, apply the configuration:

   * On a standalone instance, run `ghe-config-apply`.
   * For HA, run `ghe-config-apply` on the primary, then the replica.
   * For a cluster, run `ghe-cluster-config-apply` on the primary.

1. Check the running MSSQL image on all affected nodes to confirm that they use the image for your current feature release.

If your instance cannot access the internet, or the script cannot download the image, contact {% data variables.contact.contact_ent_support %} for offline recovery instructions.

After restoring the MSSQL image, install the corresponding replacement patch or a later release at your next scheduled downtime. See [AUTOTITLE](/admin/upgrading-your-instance/performing-an-upgrade/upgrading-with-a-hotpatch).

## Other recovery options

You can also recover by rolling back a patch, restoring a backup, or failing over to an unaffected replica. These options require you to install a replacement patch immediately after recovery to address publicly disclosed security vulnerabilities.

### Rolling back a patch or restoring a backup

If you successfully roll back a withdrawn patch, the manual MSSQL image recovery procedure is not required.

You can also avoid manual image recovery by restoring a backup. Use a backup from before the affected upgrade, and restore it to an instance that uses an unaffected MSSQL image.

1. Follow the appropriate recovery procedure. See [AUTOTITLE](/admin/upgrading-your-instance/troubleshooting-upgrades/restoring-from-a-failed-upgrade) or [AUTOTITLE](/admin/backing-up-and-restoring-your-instance/restoring-from-a-backup).
1. Immediately install the corresponding replacement patch or a later release. Do not leave the instance on a release that lacks the security fixes.

### Failing over to an unaffected replica

If you can fail over to a replica that did not install a withdrawn release, you can recover without manually restoring the MSSQL image on that replica.

1. Fail over to the unaffected replica. See [AUTOTITLE](/admin/monitoring-and-managing-your-instance/configuring-high-availability/initiating-a-failover-to-your-replica-appliance).
1. Immediately install the corresponding replacement patch or a later release on the new primary.
1. Before upgrading any former primary or other replica that installed a withdrawn release, do one of the following:

   * Replace that node.
   * Restore that node's MSSQL image using the recovery instructions from {% data variables.contact.enterprise_support %}.
