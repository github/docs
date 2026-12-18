---
title: GitHub Command Palette
intro: 'Use the command palette to navigate, search, and run commands directly from your keyboard.'
versions:
  feature: command-palette
shortTitle: GitHub Command Palette
redirect_from:
  - /get-started/using-github/github-command-palette
category:
  - Customize your experience
---

## About the {% data variables.product.prodname_command_palette %}

You can navigate, search, and run commands on {% data variables.product.github %} with the {% data variables.product.prodname_command_palette %}. The command palette is an on-demand way to show suggestions based on your current context and resources you've used recently. You can open the command palette with a keyboard shortcut from anywhere on {% data variables.product.github %}, which saves you time and keeps your hands on the keyboard.

### Fast navigation

When you open the command palette, the suggestions are optimized to give you easy access from anywhere in a repository, personal account, or organization to top-level pages like the Issues page. If the location you want isn't listed, start entering the name or number for the location to refine the suggestions.

![Screenshot of the command palette in the "octo-org/webapp" repository. Repository pages, including "Issues" and "Pull requests", are suggested.](/assets/images/help/command-palette/command-palette-ga-navigation-repo-default.png)

### Easy access to commands

The ability to run commands directly from your keyboard, without navigating through a series of menus, may change the way you use {% data variables.product.prodname_dotcom %}. For example, you can switch themes with a few keystrokes, making it easy to toggle between themes as your needs change.

![Screenshot of the "Switch theme" command in the command palette. A list of themes is displayed, including "Default dark" and "Default light".](/assets/images/help/command-palette/command-palette-ga-switch-theme.png)

## Opening the {% data variables.product.prodname_command_palette %}

Open the command palette using one of the following default keyboard shortcuts:
* Windows and Linux: <kbd>Ctrl</kbd>+<kbd>K</kbd> or <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>K</kbd>
* Mac: <kbd>Command</kbd>+<kbd>K</kbd> or <kbd>Command</kbd>+<kbd>Option</kbd>+<kbd>K</kbd>

You can customize the keyboard shortcuts you use to open the command palette in the [Accessibility section](https://github.com/settings/accessibility) of your user settings. For more information, see [Customizing your {% data variables.product.prodname_command_palette %} keyboard shortcuts](#customizing-your-github-command-palette-keyboard-shortcuts).

When you open the command palette, it shows your location at the top left and uses it as the scope for suggestions (for example, the `octo-org` organization).

![Screenshot of the command palette. The "octo-org" scope is outlined in red.](/assets/images/help/command-palette/command-palette-ga-org-scope.png)

> [!NOTE]
> If you are editing Markdown text, open the command palette with <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>K</kbd> (Windows and Linux) or <kbd>Command</kbd>+<kbd>Option</kbd>+<kbd>K</kbd> (Mac).

### Customizing your {% data variables.product.prodname_command_palette %} keyboard shortcuts

The default keyboard shortcuts used to open the command palette may conflict with your default OS and browser keyboard shortcuts. You have the option to customize your keyboard shortcuts in the [Accessibility section](https://github.com/settings/accessibility) of your account settings. In the command palette settings, you can customize the keyboard shortcuts for opening the command palette in both search mode and command mode.

## Navigating with the {% data variables.product.prodname_command_palette %}

You can use the command palette to navigate to any page that you have access to on {% data variables.product.github %}.

{% data reusables.command-palette.open-palette %}

1. Start typing the path you want to navigate to. The suggestions in the command palette change to match your text.

{% data reusables.command-palette.change-scope %}

   You can also use keystrokes to narrow your search. For more information, see [Keystroke functions](#keystroke-functions).

1. Finish entering the path, or use the arrow keys to highlight the path you want from the list of suggestions.

1. Use <kbd>Enter</kbd> to jump to your chosen location. Alternatively, use <kbd>Ctrl</kbd>+<kbd>Enter</kbd> (Windows and Linux) or <kbd>Command</kbd>+<kbd>Enter</kbd> (Mac) to open the location in a new browser tab.

## Searching with the {% data variables.product.prodname_command_palette %}

You can use the command palette to search for anything on {% data variables.product.prodname_dotcom %}.

{% data reusables.command-palette.open-palette %}

{% data reusables.command-palette.change-scope %}

1. Optionally, use keystrokes to find specific types of resource:

   * <kbd>#</kbd> Search for issues and pull requests. Within a user, organization, or repository scope, also search for discussions and projects
   * <kbd>!</kbd> Search for projects within a user, organization, or repository scope
   * <kbd>@</kbd> Search for users, organizations, and repositories. Within a user or organization scope, search for repositories, and teams in an organization
   * <kbd>/</kbd> Search for files within a repository scope

1. Begin entering your search terms. The command palette will offer you a range of suggested searches based on your search scope.

   > [!TIP]
   > You can also use the full syntax of {% data variables.product.prodname_dotcom %}'s integrated search within the command palette. For more information, see [AUTOTITLE](/search-github).

1. Use the arrow keys to highlight the search result you want and use <kbd>Enter</kbd> to jump to your chosen location. Alternatively, use <kbd>Ctrl</kbd>+<kbd>Enter</kbd> (Windows and Linux) or <kbd>Command</kbd>+<kbd>Enter</kbd> (Mac) to open the location in a new browser tab.

## Running commands from the {% data variables.product.prodname_command_palette %}

You can use the {% data variables.product.prodname_command_palette %} to run commands. For example, you can create a new repository or issue, copy a repository's clone URL, or change your theme. Repository and organization commands run in the scope shown in the command palette.

For a full list of supported commands, see [{% data variables.product.prodname_command_palette %} reference](#github-command-palette-reference).

1. The default keyboard shortcuts to open the command palette in command mode are <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>K</kbd> (Windows and Linux) or <kbd>Command</kbd>+<kbd>Shift</kbd>+<kbd>K</kbd> (Mac). If you already have the command palette open, press <kbd>></kbd> to switch to command mode. {% data variables.product.prodname_dotcom %} suggests commands based on your location.

{% data reusables.command-palette.change-scope %}

1. If the command you want is not displayed, check your scope then start entering the command name in the text box.

1. Use the arrow keys to highlight the command you want and use <kbd>Enter</kbd> to run it.

## Closing the command palette

When the command palette is active, you can use one of the following keyboard shortcuts to close the command palette:

* Search and navigation mode: <kbd>Esc</kbd> or <kbd>Ctrl</kbd>+<kbd>K</kbd> (Windows and Linux)  <kbd>Command</kbd>+<kbd>K</kbd> (Mac)
* Command mode: <kbd>Esc</kbd> or <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>K</kbd> (Windows and Linux)  <kbd>Command</kbd>+<kbd>Shift</kbd>+<kbd>K</kbd> (Mac)

If you have customized the command palette keyboard shortcuts in the Accessibility settings, your customized keyboard shortcuts will be used for both opening and closing the command palette.

## {% data variables.product.prodname_command_palette %} reference

### Keystroke functions

These keystrokes are available when the command palette is in navigation and search modes, that is, they are not available in command mode.

| Keystroke | Function |
| :- | :- |
|<kbd>></kbd>| Enter command mode. For more information, see [Running commands from the {% data variables.product.prodname_command_palette %}](#running-commands-from-the-github-command-palette). |
|<kbd>#</kbd>| Search for issues and pull requests. Within a user, organization, or repository scope, also search for discussions and projects. For more information, see [Searching with the {% data variables.product.prodname_command_palette %}](#searching-with-the-github-command-palette).|
|<kbd>@</kbd>| Search for users, organizations, and repositories. Within a user or organization scope, search for repositories, and teams in an organization. For more information, see [Searching with the {% data variables.product.prodname_command_palette %}](#searching-with-the-github-command-palette).|
|<kbd>/</kbd>| Search for files within a repository scope. For more information, see [Searching with the {% data variables.product.prodname_command_palette %}](#searching-with-the-github-command-palette). |
|<kbd>!</kbd>| Search for projects within a user, organization, or repository scope. For more information, see [Searching with the {% data variables.product.prodname_command_palette %}](#searching-with-the-github-command-palette).|
|<kbd>Ctrl</kbd>+<kbd>C</kbd> or <kbd>Command</kbd>+<kbd>C</kbd>| Copy the search or navigation URL for the highlighted result to the clipboard.|
|<kbd>Enter</kbd>| Jump to the highlighted result or run the highlighted command.|
|<kbd>Ctrl</kbd>+<kbd>Enter</kbd> or <kbd>Command</kbd>+<kbd>Enter</kbd>| Open the highlighted search or navigation result in a new browser tab.|
|<kbd>?</kbd>| Display help within the command palette.|

### Global commands

These commands are available from all scopes. Some commands are shown only if you have access to the feature.

| Command | Behavior|
| :- | :- |
|`Import repository`|Create a new repository by importing a project from another version control system. For more information, see [AUTOTITLE](/migrations/importing-source-code/using-github-importer/importing-a-repository-with-github-importer).  |
|`New agent session`|Start a new {% data variables.copilot.copilot_cloud_agent %} session. For more information, see [AUTOTITLE](/copilot/how-tos/use-copilot-agents/cloud-agent/start-copilot-sessions). |
|`New codespace`|Create a new codespace. For more information, see [AUTOTITLE](/codespaces/developing-in-a-codespace/creating-a-codespace-for-a-repository). |
|`New gist`|Open a new gist. For more information, see [AUTOTITLE](/get-started/writing-on-github/editing-and-sharing-content-with-gists/creating-gists). |
|`New organization`|Create a new organization. For more information, see [AUTOTITLE](/organizations/collaborating-with-groups-in-organizations/creating-a-new-organization-from-scratch). |
|`New project`|Create a new project. This command is not available within an organization or repository scope. For more information, see [AUTOTITLE](/issues/planning-and-tracking-with-projects/creating-projects/creating-a-project).  |
|`New repository`|Create a new repository from scratch. For more information, see [AUTOTITLE](/repositories/creating-and-managing-repositories/creating-a-new-repository). |
|`Switch theme`|Choose a different theme for the UI. For more information, see [AUTOTITLE](/get-started/accessibility/managing-your-theme-settings). |

### Organization commands

These commands are available to organization owners within the scope of an organization, or of a repository that the organization owns.

| Command | Behavior|
| :- | :- |
|`Invite someone to <organization>`|Invite a user to join the organization. For organizations that use {% data variables.product.prodname_emus %}, this command is `Add someone to <organization>`. For more information, see [AUTOTITLE](/organizations/managing-membership-in-your-organization/inviting-users-to-join-your-organization). |
|`New repository in <organization>`|Create a new repository owned by the organization. For more information, see [AUTOTITLE](/repositories/creating-and-managing-repositories/creating-a-new-repository). |
|`New team in <organization>`|Create a new team in the organization. For more information, see [AUTOTITLE](/organizations/organizing-members-into-teams/creating-a-team). |

### Repository commands

These commands are available from any page in a repository.

| Command | Behavior|
| :- | :- |
|`Copy Clone HTTP URL`|Copy the HTTPS URL for cloning the repository to the clipboard. For more information, see [AUTOTITLE](/repositories/creating-and-managing-repositories/cloning-a-repository).|
|`Copy Clone SSH URL`|Copy the SSH URL for cloning the repository to the clipboard.|
|`Copy GitHub CLI Clone Command`|Copy the {% data variables.product.prodname_cli %} command for cloning the repository to the clipboard.|
|`New discussion`|Create a new discussion in the repository. For more information, see [AUTOTITLE](/discussions/quickstart#creating-a-new-discussion).|
|`New file`|Create a new file on the default branch of the repository. For more information, see [AUTOTITLE](/repositories/working-with-files/managing-files/adding-a-file-to-a-repository).|
|`New issue`|Open a new issue in the repository. For more information, see [AUTOTITLE](/issues/tracking-your-work-with-issues/using-issues/creating-an-issue).|
