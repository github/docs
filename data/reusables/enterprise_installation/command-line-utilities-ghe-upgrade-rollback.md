When rolling back an upgrade, you must use an upgrade package file with the _.pkg_ extension. Hotpatch package files with the _.hpkg_ extension are not supported.

```shell
ghe-upgrade --allow-patch-rollback EARLIER-RELEASE-UPGRADE-PACKAGE.pkg
```

A reboot is required after running the command.

Rolling back does not roll back Elasticsearch data. If the later patch release included a newer version of Elasticsearch, Elasticsearch has already upgraded its data, and the earlier version cannot start. The rollback will then fail. To recover, upgrade to the later patch release again, or restore a virtual machine snapshot taken before the upgrade. If you might need to roll back a patch release, take a snapshot before you upgrade.
