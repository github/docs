---
title: Authenticating with GitHub CLI
intro: 'Learn the ways to authenticate {% data variables.product.prodname_cli %}, from interactive sign-in to environment variables, expiring tokens, and {% data variables.product.prodname_actions %}.'
versions:
  fpt: '*'
  ghes: '*'
  ghec: '*'
contentType: concepts
category:
  - Learn the basics
---

## About authentication in {% data variables.product.prodname_cli %}

Most {% data variables.product.prodname_cli %} commands act on your behalf on {% data variables.product.github %}, so you need to authenticate before you can use them. {% data variables.product.prodname_cli %} supports several ways to authenticate, depending on whether you are working interactively at your computer or running commands in a script or an automated environment.

* For interactive use, sign in once with `gh auth login` and {% data variables.product.prodname_cli %} stores your credentials for you.
* For scripts and automation, provide a token through an environment variable.
* For workflows, use the token that {% data variables.product.prodname_actions %} provides.

When you sign in interactively, {% data variables.product.prodname_cli %} requests expiring credentials that refresh automatically by default, which reduce the risk of a leaked token.

## Signing in interactively

1. To authenticate at your computer, run the following command from your terminal.

   ```shell
   gh auth login
   ```

1. Follow the on-screen prompts to finish signing in. When asked where you use {% data variables.product.github %}:

   * If you use {% data variables.product.prodname_dotcom_the_website %}, select **{% data variables.product.prodname_dotcom_the_website %}**.
   * If you use a different host, select **Other**, then enter your hostname, for example `octocorp.ghe.com`.

By default, {% data variables.product.prodname_cli %} stores your credentials in your operating system's keyring where one is available, and otherwise in a plain text configuration file. You do not need to manage this file yourself.

## Authenticating with an environment variable

For scripts and other non-interactive uses, you can provide a token through an environment variable instead of signing in. Set `GH_TOKEN` for {% data variables.product.prodname_dotcom_the_website %} and {% data variables.product.prodname_ghe_cloud %}, or `GH_ENTERPRISE_TOKEN` for {% data variables.product.prodname_ghe_server %}.

```shell
GH_TOKEN=YOUR-TOKEN gh api user
```

Replace `YOUR-TOKEN` with your token. When one of these variables is set, {% data variables.product.prodname_cli %} uses it instead of any stored credentials and does not write the token to disk. To set a default host for commands that are not tied to a specific repository, set the `GH_HOST` environment variable.

## Authenticating in {% data variables.product.prodname_actions %}

In a {% data variables.product.prodname_actions %} workflow, authenticate {% data variables.product.prodname_cli %} by passing the automatically provided `GITHUB_TOKEN` through the `GH_TOKEN` environment variable. This works for both {% data variables.product.prodname_dotcom_the_website %} and {% data variables.product.prodname_ghe_cloud %}.

```yaml
steps:
  - name: List open issues
    env:
      GH_TOKEN: {% raw %}${{ github.token }}{% endraw %}
    run: gh issue list --repo {% raw %}${{ github.repository }}{% endraw %}
```

For more information about the token that {% data variables.product.prodname_actions %} provides, see [AUTOTITLE](/actions/concepts/security/github_token).

On {% data variables.product.prodname_ghe_server %}, set `GH_ENTERPRISE_TOKEN` instead of `GH_TOKEN`, and set `GH_HOST` to your {% data variables.product.prodname_ghe_server %} host so that {% data variables.product.prodname_cli %} authenticates to the right instance. The following example uses `ghes.example.com` as the host.

```yaml
steps:
  - name: List open issues
    env:
      GH_HOST: ghes.example.com
      GH_ENTERPRISE_TOKEN: {% raw %}${{ github.token }}{% endraw %}
    run: gh issue list --repo {% raw %}${{ github.repository }}{% endraw %}
```

## Authenticating Git over HTTPS

When you choose HTTPS as your preferred protocol for Git operations and confirm that you want to authenticate to Git with your {% data variables.product.github %} credentials, {% data variables.product.prodname_cli %} configures itself as a Git credential helper if you do not already have one configured. This lets you run Git commands such as `git push` and `git pull` without setting up a separate credential manager or using SSH. If you already use another credential helper, {% data variables.product.prodname_cli %} stores your new credentials in that helper instead.

You can set this up at any time by running the following command.

```shell
gh auth setup-git
```

To configure Git for a single host instead of all authenticated hosts, use the `--hostname` flag, for example `gh auth setup-git --hostname github.com`.

## Using expiring, refreshable tokens

A long-lived token that does not expire grants access until you manually revoke it, so a leaked token remains a risk indefinitely.

Expiring tokens reduce that risk. With expiring credentials, {% data variables.product.prodname_cli %} stores an expiring access token together with a rotating refresh token. The access token expires within hours, and {% data variables.product.prodname_cli %} automatically exchanges the refresh token for a new one whenever a fresh access token is needed. You stay authenticated without signing in again, while a leaked access token becomes unusable within hours instead of lasting indefinitely.

Starting with {% data variables.product.prodname_cli %} version v2.108.0, `gh auth login` requests expiring credentials by default when you sign in through the browser or device flow. Versions v2.103.0 to v2.107.0 support expiring credentials as an opt-in.

Tokens that you supply with `gh auth login --with-token` or through an environment variable are not affected, and existing sign-ins keep working as they are. To switch an existing sign-in to an expiring token, sign out with `gh auth logout` and then sign in again with `gh auth login`. Signing out also revokes your current token, so any copies of it stop working.

### Availability

{% ifversion oauth-token-expiration %}
Expiring tokens are available on {% ifversion fpt or ghec %}{% data variables.product.prodname_dotcom_the_website %} and {% data variables.product.prodname_ghe_cloud %}{% else %}{% data variables.product.prodname_ghe_server %}{% endif %}. For more information about how expiring OAuth tokens and refresh tokens work, see [AUTOTITLE](/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps#expiring-access-tokens).
{% else %}
Expiring tokens are not available in this version of {% data variables.product.prodname_ghe_server %}. When you sign in, {% data variables.product.prodname_cli %} displays a warning and uses a non-expiring token instead.
{% endif %}

Whether you receive expiring credentials depends on server support. If the server does not support them, {% data variables.product.prodname_cli %} falls back to a normal, non-expiring token and displays an informational message.

To check whether your current token is an expiring one, run `gh auth status`. For more information, see [Checking authentication status](#checking-authentication-status).

### Opting out

You may need a non-expiring token, for example if a tool reads your token once and keeps using it, or if you share the same {% data variables.product.prodname_cli %} configuration across several machines or containers. To sign in with a non-expiring token, add the `--no-expiring` flag.

```shell
gh auth login --no-expiring
```

To opt out for every sign-in without passing the flag each time, disable the setting:

```shell
gh config set expiring_credentials disabled
```

To request expiring credentials for a single sign-in while the setting is disabled, use `gh auth login --no-expiring=false`.

The `--expiring` flag of `gh auth login` no longer has any effect, including `--expiring=false`. Use `--no-expiring` instead.

### Using expiring tokens with Git

To use expiring tokens for Git operations over HTTPS, {% data variables.product.prodname_cli %} must be your Git credential helper, so that it can serve and refresh the rotating credential for Git. When you sign in with expiring credentials, {% data variables.product.prodname_cli %} asks you to configure it as your Git credential helper if it is not already. To make sure {% data variables.product.prodname_cli %} is set up as the helper at any time, run `gh auth setup-git`.

We also recommend upgrading to Git 2.46 or newer. On Git 2.46 and later, {% data variables.product.prodname_cli %} can mark an expiring credential so that a caching credential helper does not store it past its lifetime. On older versions of Git, {% data variables.product.prodname_cli %} still works but prints a one-time recommendation to upgrade.

## Reading the stored token

Some scripts and extensions need the token that {% data variables.product.prodname_cli %} is using, for example to authenticate a `curl` request or another HTTP client. To print the active token, run the following command.

```shell
gh auth token
```

For an expiring credential, {% data variables.product.prodname_cli %} refreshes the access token if needed before printing it, so the token you receive is valid. To read the token for a specific host, use the `--hostname` flag. To print the current token without refreshing it, use the `--no-refresh` flag.

Because an expiring access token is short-lived, run `gh auth token` each time a script or tool needs a token, instead of storing its output and reusing it.

## Refreshing or adding scopes

Over time, a command may require additional scopes that your credentials do not yet have.

`gh auth refresh` keeps the kind of your current token, so an expiring token stays expiring and a non-expiring token stays non-expiring. To switch kinds, pass `--expiring` or `--expiring=false` to `gh auth refresh`. The `expiring_credentials` setting only applies to `gh auth login`.

To change the scopes on your existing credentials, use the following command.

```shell
gh auth refresh --scopes SCOPES
```

Replace `SCOPES` with a comma-separated list of the scopes you need.

This is separate from the automatic refresh of an expiring token, which happens in the background and does not change your scopes. See [Using expiring, refreshable tokens](#using-expiring-refreshable-tokens).

## Checking authentication status

To see which accounts you are signed in to, along with details such as token expiry, run the following command.

```shell
gh auth status
```

By default, the token itself is hidden. When a token is expired or near expiry, `gh auth status` refreshes it as part of reporting status.

Use these flags to customize the output and refresh behavior:

* To include the token in the output, add `--show-token`.
* For machine-readable output, use `--json`, which you can combine with `--show-token`.
* To report the current state without refreshing, add `--no-refresh`.

## Signing out

To sign out of an account, run the following command and follow the prompts.

```shell
gh auth logout
```

To sign out of a specific host without being prompted to choose one, use the `--hostname` flag, for example `gh auth logout --hostname github.com`.

## Using multiple accounts

You can authenticate to more than one account and switch between them with `gh auth switch`. For more information, see [AUTOTITLE](/github-cli/github-cli/using-multiple-accounts).

## Further reading

* [AUTOTITLE](/github-cli/github-cli/github-cli-reference)
* [{% data variables.product.prodname_cli %} online manual](https://cli.github.com/manual/gh)
