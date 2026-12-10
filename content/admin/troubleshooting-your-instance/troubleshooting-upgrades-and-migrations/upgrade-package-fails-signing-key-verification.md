---
title: Upgrade package fails signing key verification
intro: '{% data variables.product.company_short %} has rotated the GPG key that signs {% data variables.product.prodname_ghe_server %} upgrade packages. If {% data variables.location.product_location %} still trusts only the previous key, it cannot verify packages signed with the new key. As a result, upgrades fail.'
versions:
  ghes: '*'
shortTitle: Signing key verification
contentType: how-tos
category:
  - Troubleshoot your instance
---

## Symptoms

When you run `ghe-upgrade` to install an upgrade package, the command displays the following line and a progress bar.

```text
*** verifying upgrade package signature...
```

After the progress bar reaches 100%, the command returns to the prompt without an error message. The upgrade does not start.

Less commonly, signature verification fails with the following error.

```text
Error: The file provided is not a valid GitHub Enterprise Server package.
```

Your instance otherwise continues to work normally. The problem only appears when you install an upgrade.

## Causes

{% data variables.product.company_short %} rotated the GPG key used to sign {% data variables.product.prodname_ghe_server %} upgrade packages. New releases are signed only with the new key. If {% data variables.location.product_location %} still trusts only the previous key, it cannot verify these packages.

## Confirming the problem

These symptoms can have other causes. To confirm the problem, check which signing key your instance trusts. Follow the steps in [Verifying the current signing key](/admin/upgrading-your-instance/troubleshooting-upgrades/rotating-the-signing-key-for-upgrade-packages#verifying-the-current-signing-key).

The command in that section lists the keys in the keyring of the user who runs it. Run the command as the `admin` user and again with `sudo`. If you use high availability or clustering, check every node.

The new signing key has the fingerprint `33858AE8CAFFDEF0D37F80DD6BFE708AC5BA4808`. If any of these keyrings doesn't contain this key, your instance is affected.

## Resolving the problem

Rotate the signing key using the existing procedure. See [AUTOTITLE](/admin/upgrading-your-instance/troubleshooting-upgrades/rotating-the-signing-key-for-upgrade-packages). Before you start, review its considerations for unsupported versions. Afterward, follow its guidance on what to expect after rotating the key.

## Contacting {% data variables.contact.github_support %}

Contact {% data variables.contact.github_support %} rather than continuing if any of the following apply. For more information, see [AUTOTITLE](/support/contacting-github-support/creating-a-support-ticket).

* You need to revert a key rotation.
* The upgrade still fails after following the rotation article.
* You are unsure whether to rotate the key or how to follow the procedure.

## Further reading

* [AUTOTITLE](/admin/upgrading-your-instance/preparing-to-upgrade/overview-of-the-upgrade-process)
* [AUTOTITLE](/admin/upgrading-your-instance/troubleshooting-upgrades/known-issues-with-upgrades-to-your-instance)
