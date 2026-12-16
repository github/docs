---
title: Committing changes with GitHub Copilot in GitHub Desktop
shortTitle: Commit with Copilot
intro: 'Group selected changes into one or more local commits with {% data variables.product.prodname_copilot_short %}.'
contentType: how-tos
versions:
  feature: copilot
category:
  - Work with branches and pull requests
---

## About committing changes with {% data variables.product.prodname_copilot_short %}

{% data variables.product.prodname_copilot_short %} analyzes your selected changes, groups them into one or more commits, and writes the commit messages. Unlike generating a commit message for a manual commit, this workflow creates the commits without a separate preview of the generated messages. Review the resulting commits before sharing them.

{% data variables.product.prodname_desktop %} sends the selected changes and context to the configured model provider. {% data variables.product.prodname_copilot_short %} does not edit your working files, and unselected changes remain uncommitted. Applicable global and repository custom instructions and commit message rules can influence the generated messages.

If you're signed in to multiple accounts, {% data variables.product.prodname_desktop %} uses the repository's account for assisted commits if that account has access to {% data variables.copilot.copilot_desktop_short %}. If it doesn't, {% data variables.product.prodname_desktop %} uses another signed-in account that has access. For more information, see [AUTOTITLE](/desktop/installing-and-authenticating-to-github-desktop/using-multiple-accounts-in-github-desktop).

## Prerequisites

* Sign in to {% data variables.product.prodname_desktop %} with an account that has access to {% data variables.copilot.copilot_desktop_short %}.
* {% data variables.copilot.copilot_desktop_short %} must be enabled for your account. This setting may be managed by your organization or enterprise. See [AUTOTITLE](/copilot/how-tos/administer-copilot/manage-for-organization/manage-policies).

## Creating commits with {% data variables.product.prodname_copilot_short %}

1. In {% data variables.product.prodname_desktop %}, select the repository and branch you want to commit to.
1. In the **Changes** tab, select the files or individual changes you want to include. For more information, see [AUTOTITLE](/desktop/making-changes-in-a-branch/committing-and-reviewing-changes-to-your-project-in-github-desktop#selecting-changes-to-include-in-a-commit).
1. At the bottom of the **Changes** tab, select the dropdown menu next to the commit button, then click **Commit with Copilot**.

   ![Screenshot of the commit mode dropdown menu in {% data variables.product.prodname_desktop %}. "Commit with Copilot" is outlined in dark orange.](/assets/images/help/desktop/copilot-assisted-commit-mode-menu.png)

1. Click the commit button, which shows the {% data variables.product.prodname_copilot_short %} icon and your branch name. If prompted, review the information and confirm that you want to continue.

   ![Screenshot of the Changes tab in {% data variables.product.prodname_desktop %}. The commit button, with the Copilot icon, file count and branch name, is outlined in dark orange.](/assets/images/help/desktop/copilot-assisted-commit-button.png)

If **Push after committing** is turned on for the repository, {% data variables.product.prodname_desktop %} pushes the commits after they're created.

While the run is in progress, you can click **Cancel** when cancellation is available. If you cancel before the local commits are finalized, {% data variables.product.prodname_desktop %} attempts to undo commits created by the run while preserving your current file contents.

{% data variables.product.prodname_desktop %} remembers the commit mode for each repository. To return to manual commits, select the dropdown menu next to the commit button and click **Commit**.

## Reviewing and sharing commits

1. After the run finishes, in the left sidebar, click **History**.
1. Select the resulting commits to review their messages and changes.

Unless **Push after committing** is turned on, push the commits after reviewing them. For more information, see [AUTOTITLE](/desktop/making-changes-in-a-branch/pushing-changes-to-github-from-github-desktop).

## Changing commits or recovering from errors

If a run fails before the local commits are finalized, {% data variables.product.prodname_desktop %} attempts to undo any commits created by the run. If prompted, review and reselect your changes. If recovery needs attention, click **Retry rollback** or **Retry refresh** when offered.

If pushing fails after the commits are finalized, the commits remain on your local branch. Resolve the push error and retry the push; you do not need to create the commits again.

* Before pushing, you can undo the most recent commit or reset to an earlier commit to undo a series of unpushed commits. See [AUTOTITLE](/desktop/managing-commits/undoing-a-commit-in-github-desktop) and [AUTOTITLE](/desktop/managing-commits/resetting-to-a-commit-in-github-desktop).
* After pushing, you can revert a commit without removing it from the branch history. See [AUTOTITLE](/desktop/managing-commits/reverting-a-commit-in-github-desktop).

## Limitations

Assisted commits do not support submodule changes or unresolved conflicts. Some partial selections, including changes to renamed, binary, or very large files, are also unsupported. Select whole files where possible, or use manual commit mode for unsupported changes.

For a partial file selection, the combined size of the base version and the version after Git applies its content filters must be 4 MiB or less. Larger whole-file selections may still be committed, subject to the overall prompt limit.

The selected-change prompt, including repository rules and other context, is limited to 4 MiB. Models may have smaller context limits. If your selection is too large, select fewer changes and try again.
