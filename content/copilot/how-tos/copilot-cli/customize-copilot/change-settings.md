---
title: Changing settings with the `/settings` command
shortTitle: Change settings
allowTitleToDifferFromFilename: true
intro: 'Customize the interface and behavior of {% data variables.copilot.copilot_cli %} to suit your workflow and repositories.'
versions:
  feature: copilot
contentType: how-tos
category:
  - Configure Copilot # Copilot discovery page
  - Configure Copilot CLI # Copilot CLI bespoke page
docsTeamMetrics:
  - copilot-cli
---

Use the `/settings` slash command in an interactive session to display the settings dashboard, where you can browse configuration areas, find settings, and change their values.

The settings dashboard has a sidebar where you can choose from a thematically grouped collection of settings. When you select a collection, the main pane displays the settings or resources for that collection. In a narrow window, you see one pane at a time.

> [!NOTE]
> Settings always apply to {% data variables.copilot.copilot_cli_short %} on your own machine. If you connect to a session that runs somewhere else—such as a cloud environment or a session you join with `copilot --connect`—any changes you make using the `/settings` command are saved to the settings files on your machine, in the scope you choose. In this situation, changes do not affect the session you are connected to, which uses the settings on the machine where it runs. While you are connected, some areas, such as the lists of installed MCP servers and plugins, are not available in the settings dashboard.

## Opening the settings dashboard

1. Enter `/settings`:

   ```copilot copy
   /settings
   ```

1. In the sidebar, use <kbd>↑</kbd> and <kbd>↓</kbd> to select an area. For example, under **Interface**, select **Timeline**. Press <kbd>Enter</kbd> to move into its settings pane.
1. Select a setting, such as `renderMarkdown`, and press <kbd>Enter</kbd> to change it. Boolean settings cycle between enabled, disabled, and unset. Other editable values open an editor or a list of choices.

Settings are saved as you change them. Many changes take effect immediately. If you do not know which area contains a setting, select **All settings** under **Maintenance**.

Areas under **Capabilities**, such as **MCP servers**, show the items you can manage, such as installed servers. Some also have a **Settings** view. When navigating those views, use <kbd>←</kbd> and <kbd>→</kbd> to switch between them. Some other areas, such as **Account**, open a separate dialog when you press <kbd>Enter</kbd>.

The available keyboard actions depend on which pane has focus:

<!-- Force table-layout: auto so the first column shrinks to its content width on all viewports. The site applies table-layout: fixed below 544px, which would otherwise collapse the first column and make its keys overflow. -->

<table style="table-layout: auto;">
  <thead>
    <tr>
      <th style="white-space: nowrap;">Key</th>
      <th style="width: 100%;">Action and context</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="white-space: nowrap;"><kbd>↑</kbd> / <kbd>↓</kbd></td>
      <td>Move between areas in the sidebar, or between settings in a settings list.</td>
    </tr>
    <tr>
      <td style="white-space: nowrap;"><kbd>Enter</kbd> / <kbd>Tab</kbd> / <kbd>→</kbd></td>
      <td>From the sidebar, enter the selected area.</td>
    </tr>
    <tr>
      <td style="white-space: nowrap;"><kbd>Enter</kbd></td>
      <td>In a settings list, change the selected boolean setting or open its value editor.</td>
    </tr>
    <tr>
      <td style="white-space: nowrap;"><kbd>Ctrl</kbd>+<kbd>R</kbd></td>
      <td>In a settings list, remove the selected setting's saved value from the current scope. An inherited value or default can then apply.</td>
    </tr>
    <tr>
      <td style="white-space: nowrap;"><kbd>Ctrl</kbd>+<kbd>E</kbd></td>
      <td>In a settings list, open the current scope's settings file in your editor.</td>
    </tr>
    <tr>
      <td style="white-space: nowrap;"><kbd>Esc</kbd></td>
      <td>Back out of editing or search, then return to the sidebar (or search results). From the sidebar, close the dashboard.</td>
    </tr>
  </tbody>
</table>

## Finding a setting or configuration area

Use global search when you do not know where to find a setting or resource:

1. With the sidebar focused, press <kbd>/</kbd>.
1. Type a search term. Results include visible settings, configuration areas, and local resources, such as installed plugins.
1. Use <kbd>↑</kbd> and <kbd>↓</kbd> to select a result, then press <kbd>Enter</kbd> to open it.

When you return from a result, the search remains open. Press <kbd>Esc</kbd> to clear the query, then press <kbd>Esc</kbd> again to return to the sidebar.

Pressing <kbd>/</kbd> inside a settings list instead filters that list by setting name or description.

You can open some areas directly with `/config`. For example, `/config mcp` opens **MCP servers**. Bare `/config` opens the same dashboard as `/settings`, and it also supports the inline settings forms described below.

## Choosing where to save a setting

The settings lists in the dashboard open in the **User** scope by default. A scope determines which settings file you are viewing and where your changes are saved. The dashboard can edit settings in three files:

| Scope | Settings file | Purpose |
| --- | --- | --- |
| **User** | `~/.copilot/settings.json` by default | Your personal defaults across repositories. |
| **Repo** | `.github/copilot/settings.json` | Settings for everyone working in this repository. Commit this file to share them. |
| **Repo (local)** | `.github/copilot/settings.local.json` | Your personal settings for this repository only. Add this file to `.gitignore` so you do not share them. |

The repository file paths are relative to the repository's root directory. You do not need to create all three files before using the dashboard.

Areas with settings that can be changed for a repository show a **Scope** selector above the settings list. While navigating the list, press <kbd>Tab</kbd> or <kbd>Shift</kbd>+<kbd>Tab</kbd> to switch between **User**, **Repo**, and **Repo (local)**. Other areas offer only **User** settings.

Each scope shows its own saved values, not a combined view of all three files. Changing or resetting a setting affects only the selected scope's file. Switching scopes does not change which settings the CLI uses.

For settings such as `includeCoAuthoredBy`, a value saved in **Repo (local)** takes precedence over **Repo**, which takes precedence over **User**. Changing your **User** value does not remove a repository override. Some settings combine restrictions instead. For example, a repository's list of disabled skills adds to your personal list rather than replacing it.

If a setting is also saved in another scope, its row shows a label in the **Modified in** column to the right of the value:

* `user`, `repo`, or `local` identifies another scope where the setting is saved.
* A leading `!`, such as `!repo` or `!local`, means that scope overrides the value in the scope you are viewing.

For example, if `includeCoAuthoredBy` is `on` in **User** and `off` in **Repo**, the **User** list still shows `on`, with `!repo` beside it. The repository value takes precedence. If you save a setting that another scope overrides, the confirmation message tells you that the value you saved is still overridden.

To change the repository value, switch to **Repo**. To remove it, select the setting in **Repo** and press <kbd>Ctrl</kbd>+<kbd>R</kbd>. Your **User** value then applies unless **Repo (local)** also sets it.

Settings locked by your organization or device management policy are labeled `(managed)` and cannot be changed here.

For the available settings and how configuration sources combine, see [AUTOTITLE](/copilot/reference/copilot-cli-reference/cli-config-dir-reference).

## Changing individual settings

If you know a setting's name, you can use these forms in the interactive prompt box. Replace `KEY` with the setting name and `VALUE` with the value to save.

| Command | Action |
| --- | --- |
| `/settings KEY VALUE` | Save a value. For example, `/settings autoUpdate off`. |
| `/settings show KEY` | Print the current value. For example, `/settings show theme`. Secret values, such as tokens, are masked. |
| `/settings unset KEY` | Remove the saved value so an inherited value or default can apply. For example, `/settings unset autoUpdate`. |
| `/settings KEY` | Open a focused editor for a setting. `/settings theme` and `/settings model` open dedicated pickers. For a group of settings, such as `sidebar`, print their values instead. |

As you enter a command, the CLI suggests setting names and supported boolean or enum values.

* **Boolean settings** accept `on`/`off` or `true`/`false`.
* **Settings with fixed choices** accept one of those values. For example, `/settings theme dim`.
* **Nested settings** use a dotted path. For example, `/settings footer.showBranch off`.

Inline changes target your user settings by default. To set, show, or unset a repository-overridable setting in another scope, add `--repo` or `--local`. For example:

```copilot copy
/settings --repo includeCoAuthoredBy false
```

The scope options require a setting command. They do not open the dashboard in that scope.

## Resolving settings problems

Some settings, such as `experimental` and proxy settings, require a restart to take full effect. Follow the CLI's restart guidance when you change them.

Lists, other structured values, and some security-sensitive settings cannot be changed inline. Change these settings in the dashboard instead, or press <kbd>Ctrl</kbd>+<kbd>E</kbd> in a settings list to edit the settings file directly. If the file opens in an external editor, follow the CLI's guidance about reloading or restarting after saving.

If a startup warning reports configuration problems, or a setting does not behave as expected:

1. Enter `/config problems` to open **Problems** under **Maintenance**, then press <kbd>Enter</kbd> to move into the problems list.
1. Select a reported problem, such as an unknown key or invalid value, and read its details.
1. Fix the problem:

   * To remove an unknown key, press <kbd>Enter</kbd>, then press <kbd>Enter</kbd> again to confirm.
   * To edit the file that contains the problem, press <kbd>Ctrl</kbd>+<kbd>E</kbd>. Correct the reported issue, save the file, and reopen the dashboard to check it again.

## Further reading

* [AUTOTITLE](/copilot/how-tos/copilot-cli/set-up-copilot-cli/configure-copilot-cli)
* [AUTOTITLE](/copilot/how-tos/copilot-cli/customize-copilot/overview)
