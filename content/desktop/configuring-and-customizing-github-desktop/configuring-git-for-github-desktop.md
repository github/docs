---
title: Configuring Git for GitHub Desktop
shortTitle: Configuring Git
intro: 'You can manage Git configuration settings for your local repositories with {% data variables.product.prodname_desktop %}.'
redirect_from:
  - /desktop/getting-started-with-github-desktop/configuring-git-for-github-desktop
  - /desktop/installing-and-configuring-github-desktop/configuring-git-for-github-desktop
  - /desktop/installing-and-configuring-github-desktop/configuring-and-customizing-github-desktop/configuring-git-for-github-desktop
versions:
  fpt: '*'
  ghec: '*'
  ghes: '*'
category:
  - Configure and customize GitHub Desktop
---
## About Git configuration for {% data variables.product.prodname_desktop %}

You can choose how {% data variables.product.prodname_desktop %} sets the name and email address on your commits. In the **Git** settings pane, on the **Author** tab, choose one of these options:

* **Use Git configuration** is the default. Commits use your existing Git name and email address, including any repository-specific settings. Editing this identity in {% data variables.product.prodname_desktop %} changes your global Git configuration, which other applications also use.
* **Use a separate identity for each account** lets you keep work and personal commit identities separate. For commits made in {% data variables.product.prodname_desktop %}, the repository's assigned account selects the name and email address, instead of your Git configuration. Repositories without an assigned account continue using Git configuration.

The account used to authenticate to a repository and the author recorded on a commit serve different purposes. Choosing an account identity does not guarantee attribution on {% data variables.product.github %}. Use a verified email address associated with the intended account, or that account's {% data variables.product.github %}-provided `noreply` email address.

{% data variables.product.prodname_desktop %} warns you before committing if the commit email address does not match the repository account's verified or `noreply` addresses. If the account is signed out, sign in again to check attribution.

{% data variables.product.prodname_desktop %} also allows you to change the default branch name that you would like to use when creating new repositories. By default, {% data variables.product.prodname_desktop %} uses `main` as the default branch name in any new repositories you create.

> [!TIP]
> Anyone can see the email address on your public commits. To keep your email address private, use your {% data variables.product.github %}-provided `noreply` email address. See [AUTOTITLE](/account-and-profile/how-tos/email-preferences/setting-your-commit-email-address).

## Configuring your global author information

Configuring your global author information in {% data variables.product.prodname_desktop %} updates the name and email address in your global Git configuration. Git uses these defaults unless repository-specific settings or other Git overrides take precedence.

{% mac %}

{% data reusables.desktop.mac-select-desktop-menu %}
1. In the "Settings" window, click **Git**.
1. Click the **Author** tab.
1. Select **Use Git configuration**, then next to the global identity, click **Edit**.

   ![Screenshot of the "Author" tab on a Mac. The expanded global identity editor is outlined in dark orange.](/assets/images/help/desktop/mac-git-global-identity.png)

{% data reusables.desktop.name-field-git-config %}
{% data reusables.desktop.select-email-git-config %}
{% data reusables.desktop.click-save-git-config %}

{% endmac %}

{% windows %}

{% data reusables.desktop.windows-choose-options %}
1. In the "Options" window, click **Git**.
1. Click the **Author** tab.
1. Select **Use Git configuration**, then next to the global identity, click **Edit**.

   ![Screenshot of the "Author" tab in Windows Options. The expanded global identity editor is outlined in dark orange.](/assets/images/help/desktop/windows-git-global-identity.png)

{% data reusables.desktop.name-field-git-config %}
{% data reusables.desktop.select-email-git-config %}
{% data reusables.desktop.click-save-git-config %}

{% endwindows %}

## Using a separate commit identity for each account

Use account identities when you want {% data variables.product.prodname_desktop %} to choose your commit name and email address based on the account assigned to each repository. First, sign in to your accounts and assign an account to each repository. See [AUTOTITLE](/desktop/installing-and-authenticating-to-github-desktop/using-multiple-accounts-in-github-desktop).

Each identity starts with the account's profile name, or username if no profile name is set, and preferred email address. These values follow account profile updates until you edit them. Editing one field does not stop updates to the other field.

{% mac %}

{% data reusables.desktop.mac-select-desktop-menu %}
1. In the "Settings" window, click **Git**.
1. Click the **Author** tab.
1. Under "Commit name and email", select **Use a separate identity for each account**.
1. Next to an account's identity, click **Edit**.

   ![Screenshot of account identities on a Mac. The expanded @octocat editor is outlined in dark orange, with @mona below it.](/assets/images/help/desktop/mac-git-account-identities.png)

1. In the "Name" and "Email" fields, type the name and email address you want to use for that account's commits.
1. To edit another account's identity, click **Done**, then click **Edit** next to the other account.
1. Click **Save**.

{% endmac %}

{% windows %}

{% data reusables.desktop.windows-choose-options %}
1. In the "Options" window, click **Git**.
1. Click the **Author** tab.
1. Under "Commit name and email", select **Use a separate identity for each account**.
1. Next to an account's identity, click **Edit**.

   ![Screenshot of Windows Options. The @octocat editor is outlined in dark orange, with @mona and the unchecked external app option also visible.](/assets/images/help/desktop/windows-git-account-identities.png)

1. In the "Name" and "Email" fields, type the name and email address you want to use for that account's commits.
1. To edit another account's identity, click **Done**, then click **Edit** next to the other account.
1. Click **Save**.

{% endwindows %}

**Done** only closes an identity editor. **Save** applies your changes, and **Cancel** discards unsaved changes.

Changes to an account's identity apply to all repositories assigned to that account. The saved name and email address remain available after you sign out, so you can continue making local commits in repositories that keep their account assignment. Signing out still removes the account's authentication credentials.

By default, account identities only affect commits made in {% data variables.product.prodname_desktop %}. They do not change your Git configuration or the identity used by other applications.

Account identities do not rewrite existing commits. Git preserves the original author when you amend, rebase, or cherry-pick a commit.

## Using account identities in external applications

To use your account identities as defaults in command-line Git or other Git applications, enable **Manage authorship for external applications**. This additional setting is off by default and is only shown when **Use a separate identity for each account** is selected.

1. In the **Git** settings pane, on the **Author** tab, select **Use a separate identity for each account**.
1. Select **Manage authorship for external applications**.
1. Click **Save**.

{% data variables.product.prodname_desktop %} adds an include to your global Git configuration. This supplies default names and email addresses for repositories tracked by {% data variables.product.prodname_desktop %} that have an assigned account, including their linked worktrees. Nested repositories and submodules do not inherit an identity just because they are inside a tracked repository.

These are Git defaults, not enforced identities. Repository-local and worktree-specific Git settings, explicit author or committer settings, and environment or command-line overrides retain their normal precedence. An external application can therefore use a different identity from {% data variables.product.prodname_desktop %}.

> [!IMPORTANT]
> Assign the same account to tracked checkouts that share linked worktrees. If their assignments differ, the last matching entry in the generated Git configuration supplies the external defaults for the entire worktree network, including unassigned worktrees.

{% data variables.product.prodname_desktop %} synchronizes identity and repository assignment changes while it is running. Existing defaults remain in Git configuration when you close the app, but changes are not synchronized until it is running again.

To stop managing external applications, deselect **Manage authorship for external applications** and click **Save**. This removes the managed include and reveals your current Git settings, rather than restoring an older name or email address. {% data variables.product.prodname_desktop %} continues using your per-account identities.

Selecting **Use Git configuration** and saving also deactivates external management, but remembers the checkbox selection. If you switch back to separate account identities and save, the saved selection takes effect again.

## Configuring different author information for an individual repository

When **Use Git configuration** is selected, you can change the name and email address used to author commits in a specific repository. This local Git configuration overrides your global Git configuration settings for this repository only.

If you use a separate identity for each account and the repository has an assigned account, {% data variables.product.prodname_desktop %} uses that account's identity instead of repository-specific Git author settings. To change it, follow [Using a separate commit identity for each account](#using-a-separate-commit-identity-for-each-account). To use repository-specific Git author settings in {% data variables.product.prodname_desktop %} instead, select **Use Git configuration** in the **Git** settings pane and save.

{% mac %}

1. To switch to the repository for which you want to set specific configuration, use the "Current Repository" dropdown menu.

   ![Screenshot of the repository bar in GitHub Desktop. Next to "Current Repository", a dropdown icon is highlighted with an orange outline.](/assets/images/help/desktop/current-repo-dropdown.png)

{% data reusables.desktop.mac-repository-settings-menu %}
{% data reusables.desktop.select-git-config %}
{% data reusables.desktop.use-local-git-config %}
{% data reusables.desktop.local-config-name %}
{% data reusables.desktop.select-email-git-config %}
{% data reusables.desktop.repository-settings-save %}

{% endmac %}

{% windows %}

{% data reusables.desktop.windows-repository-settings-menu %}
{% data reusables.desktop.select-git-config %}
{% data reusables.desktop.use-local-git-config %}
{% data reusables.desktop.local-config-name %}
{% data reusables.desktop.select-email-git-config %}
{% data reusables.desktop.repository-settings-save %}

{% endwindows %}

## Configuring your default branch for new repositories

You can configure the default branch that will be used when you create a new repository in {% data variables.product.prodname_desktop %}. For more information about the default branch, see [AUTOTITLE](/pull-requests/reference/branches#about-the-default-branch).

{% mac %}

{% data reusables.desktop.mac-select-desktop-menu %}
1. In the "Settings" window, click **Git**.
1. Click the **Default branch** tab.
1. Edit the name of the default branch as needed.
{% data reusables.desktop.click-save-git-config %}

{% endmac %}

{% windows %}

{% data reusables.desktop.windows-choose-options %}
1. In the "Options" window, click **Git**.
1. Click the **Default branch** tab.
1. Edit the name of the default branch as needed.
{% data reusables.desktop.click-save-git-config %}

{% endwindows %}

## Configuring your shell environment for Git hooks

{% data variables.product.prodname_desktop %} runs Git hooks in your configured shell environment. This means hooks have access to the same environment variables, shell configuration files (such as `.bash_profile` or `.zshrc`), and tools as when you run Git from the command line. Tools installed via version managers, such as `nvm` or `rbenv`, will also be available to your hooks.

You can configure hook environment settings in the **Hooks** tab of the **Git** settings pane.

{% mac %}

{% data reusables.desktop.mac-select-desktop-menu %}
1. In the "Settings" window, click **Git**.
1. Click the **Hooks** tab.

{% endmac %}

{% windows %}

{% data reusables.desktop.windows-choose-options %}
1. In the "Options" window, click **Git**.
1. Click the **Hooks** tab.

{% endwindows %}

The following settings are available:

* **Load Git hook environment variables from shell**: When enabled, {% data variables.product.prodname_desktop %} loads environment variables from your shell when executing Git hooks. Enable this if your hooks depend on tools installed via version managers such as `nvm`, `rbenv`, or `asdf`.

{% mac %}

* **Cache Git hook environment variables**: Caches hook environment variables to improve performance. Disable this if your hooks rely on frequently changing environment variables.

{% endmac %}

For more information about Git hooks in {% data variables.product.prodname_desktop %}, see [AUTOTITLE](/desktop/making-changes-in-a-branch/working-with-git-hooks-in-github-desktop).

## Further reading

* [AUTOTITLE](/account-and-profile/how-tos/email-preferences/adding-an-email-address-to-your-github-account)
* [AUTOTITLE](/account-and-profile/how-tos/email-preferences/setting-your-commit-email-address)
* [AUTOTITLE](/pull-requests/reference/branches)
* [AUTOTITLE](/get-started/git-basics)
