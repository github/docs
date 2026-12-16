---
title: Installing GitHub Copilot CLI
shortTitle: Install Copilot CLI
intro: Learn how to install {% data variables.copilot.copilot_cli_short %} so that you can use {% data variables.product.prodname_copilot_short %} directly from the command line.
product: '{% data reusables.gated-features.copilot-cli %}'
versions:
  feature: copilot
redirect_from:
  - /copilot/how-tos/set-up/install-copilot-in-the-cli
  - /copilot/github-copilot-in-the-cli/enabling-github-copilot-in-the-cli
  - /copilot/github-copilot-in-the-cli/setting-up-github-copilot-in-the-cli
  - /copilot/github-copilot-in-the-cli/installing-github-copilot-in-the-cli
  - /copilot/managing-copilot/configure-personal-settings/installing-github-copilot-in-the-cli
  - /copilot/how-tos/personal-settings/installing-github-copilot-in-the-cli
  - /copilot/how-tos/set-up/installing-github-copilot-in-the-cli
  - /copilot/how-tos/set-up/install-copilot-cli
  - /copilot/how-tos/copilot-cli/install-copilot-cli
contentType: how-tos
category:
  - Configure Copilot # Copilot discovery page
  - Configure Copilot CLI # Copilot CLI bespoke page
docsTeamMetrics:
  - copilot-cli
---

To find out about {% data variables.copilot.copilot_cli_short %} before you install it, see [AUTOTITLE](/copilot/concepts/copilot-surfaces/copilot-cli).

## Prerequisites

* **An active {% data variables.product.prodname_copilot %} subscription**, unless you use your own model provider or sign in with an eligible Microsoft Entra account. Your model provider may charge separately for usage. Microsoft Entra sign-in is currently supported only on Windows and macOS. For account requirements, see [AUTOTITLE](/copilot/how-tos/copilot-cli/set-up-copilot-cli/authenticate-copilot-cli).
* (On Windows) **PowerShell**. {% data variables.copilot.copilot_cli_short %} can also use Windows PowerShell 5.1.
* (On macOS) **macOS 14 or later**. Startup on macOS Ventura 13.5 and later Ventura releases is best effort. The CLI doesn't start on versions earlier than 13.5.
* (On Linux) **OpenSSL runtime libraries**. Install the `libssl` and `libcrypto` libraries for OpenSSL 3, or use a matching OpenSSL 1.1.1 pair maintained by your distribution.

If you have access to {% data variables.product.prodname_copilot %} via your organization or enterprise, you cannot use {% data variables.copilot.copilot_cli_short %} if your organization owner or enterprise administrator has disabled it in the organization or enterprise settings. See [AUTOTITLE](/copilot/how-tos/administer-copilot/manage-for-organization/manage-policies).

## Installing or updating {% data variables.copilot.copilot_cli_short %}

You can install {% data variables.copilot.copilot_cli_short %} using WinGet (Windows), Homebrew (macOS and Linux), npm (all platforms), or an install script (macOS and Linux).

### Installing with npm (all platforms)

Prerequisite: {% data variables.copilot.copilot_cli_npm_version %}.

```shell copy
npm install -g @github/copilot
```

> [!NOTE]
> If you have `ignore-scripts=true` in your `~/.npmrc` file, you must use the command:
>
> ```shell copy
> npm_config_ignore_scripts=false npm install -g @github/copilot
> ```

To install the prerelease version:

```shell copy
npm install -g @github/copilot@prerelease
```

### Installing with WinGet (Windows)

```powershell copy
winget install GitHub.Copilot
```

To install the prerelease version:

```powershell copy
winget install GitHub.Copilot.Prerelease
```

### Installing with Homebrew (macOS and Linux)

```shell copy
brew install --cask copilot-cli
```

To install the prerelease version:

```shell copy
brew install --cask copilot-cli@prerelease
```

### Installing with the install script (macOS and Linux)

```shell copy
curl -fsSL https://gh.io/copilot-install | bash
```

Or:

```shell copy
wget -qO- https://gh.io/copilot-install | bash
```

To run as root and install to `/usr/local/bin`, use `| sudo bash`.

To install to a custom directory, set the `PREFIX` environment variable. It defaults to `/usr/local` when run as root or `$HOME/.local` when run as a non-root user.

To install a specific version, set the `VERSION` environment variable. It defaults to the latest version.

For example, to install version `v0.0.369` to a custom directory:

```shell copy
curl -fsSL https://gh.io/copilot-install | VERSION="v0.0.369" PREFIX="$HOME/custom" bash
```

### Download from {% data variables.product.prodname_dotcom_the_website %}

You can download the executables directly from [the `copilot-cli` repository](https://github.com/github/copilot-cli/releases/?utm_source=docs-article-cli-releases&utm_medium=docs&utm_campaign=ignite-nov-2026).

Download the executable for your platform, unpack it, and run.

## Authenticating with {% data variables.copilot.copilot_cli_short %}

On first launch, if you're not currently logged in and no custom model provider is configured, you'll be prompted to use the `/login` slash command. Enter this command and follow the on-screen instructions to authenticate with your {% data variables.product.github %} account or your Microsoft Entra account. For more information on the authentication process, see [AUTOTITLE](/copilot/how-tos/copilot-cli/set-up-copilot-cli/authenticate-copilot-cli).

### Authenticating with a {% data variables.product.pat_generic %}

You can also authenticate using a {% data variables.product.pat_v2 %} with the "{% data variables.product.prodname_copilot_short %} Requests" permission enabled.

{% data reusables.copilot.copilot-cli-pat-steps %}

## Next steps

You can now use {% data variables.product.prodname_copilot_short %} from the command line. See [AUTOTITLE](/copilot/how-tos/copilot-cli/use-copilot-cli/overview).

For a list of commands for {% data variables.copilot.copilot_cli_short %}, including the command to update, see [AUTOTITLE](/copilot/reference/copilot-cli-reference/cli-command-reference).
