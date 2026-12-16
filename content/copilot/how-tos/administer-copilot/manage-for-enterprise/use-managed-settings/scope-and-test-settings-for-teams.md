---
title: Scoping and testing enterprise-managed settings with enterprise teams
shortTitle: Scope and test settings for teams
allowTitleToDifferFromFilename: true
intro: Apply managed settings to specific enterprise teams, and verify how changes affect users with different team memberships.
permissions: Enterprise owners
versions:
  feature: copilot
contentType: how-tos
category:
  - Configure Copilot
  - Manage Copilot for a team
---

With a server-managed deployment, you can apply managed settings to specific enterprise teams, whether to support different workflows or to test a change with a small group. This article explains how {% data variables.product.github %} combines your enterprise and team files for each user, shows the effective settings that different users receive, and describes how to check that a change affects the intended users.

These instructions apply to server-managed deployments that use `copilot/{% data variables.copilot.team_mappings_file %}` and `copilot/{% data variables.copilot.team_settings_directory %}`. For an introduction to team files, see [AUTOTITLE](/copilot/how-tos/administer-copilot/manage-for-enterprise/use-managed-settings/override-settings-for-teams).

## How enterprise and team settings combine

For each user, {% data variables.product.github %} combines your enterprise `{% data variables.copilot.managed_setting_file %}` file with every team file mapped to an enterprise team that the user belongs to. Clients receive one set of effective settings.

By default, a team file can only further restrict a setting that the enterprise file sets, and not relax it. A team file can relax or replace a value only if the enterprise file omits the key or marks it as `overridable`.

The examples in this table show how different enterprise values for `permissions.allow` affect the settings received by team members and users without a team value.

| Enterprise file sets | Team file sets | Team members receive | Users without a team value receive |
| --- | --- | --- | --- |
| No `allow` key | `"allow": ["Shell(git status)", "Shell(npm test *)"]` | `"allow": ["Shell(git status)", "Shell(npm test *)"]`, the team value | No `allow` key |
| `"allow": { "overridable": ["Shell(git status)", "Shell(git log *)"] }` | `"allow": ["Shell(git status)", "Shell(npm test *)"]` | `"allow": ["Shell(git status)", "Shell(npm test *)"]`, because the team value replaces the overridable default | `"allow": ["Shell(git status)", "Shell(git log *)"]`, the default |
| `"allow": ["Shell(git status)", "Shell(git log *)"]` | `"allow": ["Shell(git status)", "Shell(npm test *)"]` | `"allow": ["Shell(git status)"]`, only the entries that appear in both lists | `"allow": ["Shell(git status)", "Shell(git log *)"]`, the enterprise value |

In the last row, the enterprise `allow` list isn't overridable, so team members receive only the rules that both files allow. The team can't add `Shell(npm test *)`, and it can remove `Shell(git log *)`.

Entries must match exactly, so `Shell(git *)` in one file and `Shell(git status)` in the other don't count as a match. For `ask` and `deny`, team members receive every rule from both files, so a team can add rules that require approval or block operations, but can't remove the enterprise rules.

You don't need `overridable` to give an enterprise team a setting that the enterprise file leaves unset. If the enterprise file omits a key, there is nothing to overwrite. A team file can set the key, and only that team's members receive it.

Use `overridable` only when you want a default for everyone else that enterprise teams can replace. An overridable default applies to every user who doesn't receive a team value for that key, including users who aren't in any mapped enterprise team.

## Example configuration

In this example, an enterprise wants to pilot shell permission rules with the `copilot-pilot` enterprise team. The `platform-eng` enterprise team uses a second set of rules. The enterprise sets a default model and disables bypass mode for everyone but has no shell permission rules.

`copilot/{% data variables.copilot.managed_setting_file %}` contains no `permissions.allow`, `permissions.ask`, or `permissions.deny` keys, so it adds no permission rules for users outside the pilot:

```json
{
  "model": { "overridable": "fusion" },
  "permissions": {
    "disableBypassPermissionsMode": "disable"
  }
}
```

`copilot/{% data variables.copilot.team_mappings_file %}` maps one settings file to each enterprise team:

```json
{
  "pilot.json": ["copilot-pilot"],
  "platform.json": ["platform-eng"]
}
```

`copilot/{% data variables.copilot.team_settings_directory %}pilot.json` contains the rules being piloted:

```json
{
  "permissions": {
    "allow": ["Shell(git status)", "Shell(git diff *)", "Shell(npm test *)"],
    "ask": ["Shell(git push *)"],
    "deny": ["Shell(rm -rf *)"]
  }
}
```

`copilot/{% data variables.copilot.team_settings_directory %}platform.json` contains rules for the platform team. It also sets `model` to `"unmanaged"`, so platform engineers don't receive the enterprise's default model:

```json
{
  "model": "unmanaged",
  "permissions": {
    "allow": ["Shell(git status)", "Shell(terraform plan *)"],
    "ask": ["Shell(git push *)", "Shell(terraform apply *)"],
    "deny": ["Shell(rm -rf *)"]
  }
}
```

## Effective settings for each user

The following examples show the effective settings that {% data variables.product.github %} sends to each user's clients for the example configuration.

### A user who isn't in a mapped enterprise team

Alex isn't a member of `copilot-pilot` or `platform-eng`, so Alex receives only the enterprise file's values:

```json
{
  "model": "fusion",
  "permissions": {
    "disableBypassPermissionsMode": "disable"
  }
}
```

New conversations start with `fusion`, and Alex can't turn on bypass mode. Alex receives no managed permission rules, so tool requests follow the ordinary permission flow. The pilot doesn't add any approval prompts for Alex.

### A member of the pilot team

Blake is a member of `copilot-pilot`, so Blake receives the enterprise values plus the values from `pilot.json`:

```json
{
  "model": "fusion",
  "permissions": {
    "allow": ["Shell(git status)", "Shell(git diff *)", "Shell(npm test *)"],
    "ask": ["Shell(git push *)"],
    "deny": ["Shell(rm -rf *)"],
    "disableBypassPermissionsMode": "disable"
  }
}
```

For Blake:

* `git status`, `git diff`, and `npm test` commands run without a prompt.
* `git push` commands require approval every time, even if Blake approved one earlier.
* `rm -rf` commands are blocked.
* Other supported operations, such as `git log` commands, require approval. Because Blake's effective settings include managed permission rules, operations that don't match a rule default to requiring approval.

### A member of more than one mapped enterprise team

Casey is a member of both `copilot-pilot` and `platform-eng`. Before {% data variables.product.github %} applies team values beneath the enterprise settings, it combines Casey's team files using the least restrictive value for each key:

```json
{
  "permissions": {
    "allow": ["Shell(git status)", "Shell(git diff *)", "Shell(npm test *)", "Shell(terraform plan *)"],
    "ask": ["Shell(git push *)"],
    "deny": ["Shell(rm -rf *)"],
    "disableBypassPermissionsMode": "disable"
  }
}
```

For Casey:

* `allow` contains every rule from either team file.
* `ask` and `deny` contain only the rules that both team files include. `terraform apply` commands don't match an `ask` rule for Casey, because `pilot.json` doesn't include that rule. They're treated like any other unmatched operation.
* `model` is omitted, because `platform.json` sets it to `"unmanaged"`. Casey's clients use their usual model selection.

If a rule must apply to users who belong to several enterprise teams, include it in every team file mapped to those teams.

## Avoid empty lists as overridable enterprise defaults

An empty list is a managed value, not an absent one. Permission lists have no `"unmanaged"` value, so an overridable empty list applies to every user who doesn't receive a team value.

For example, suppose the enterprise file in the example configuration also sets empty overridable defaults:

```json
{
  "model": { "overridable": "fusion" },
  "permissions": {
    "disableBypassPermissionsMode": "disable",
    "deny": { "overridable": [] },
    "allow": { "overridable": [] }
  }
}
```

Blake's effective settings don't change, because `pilot.json` replaces both defaults. Alex now receives the empty lists:

```json
{
  "model": "fusion",
  "permissions": {
    "allow": [],
    "deny": [],
    "disableBypassPermissionsMode": "disable"
  }
}
```

Alex's effective settings now include managed permission keys, so operations that don't match a rule require approval. An empty `allow` list matches nothing, so every supported operation requires approval. Alex can't turn on bypass mode to skip these prompts. Every user without a team value for `allow` or `deny`, including every user who isn't in a mapped enterprise team, is affected in the same way.

To scope a permission rule to an enterprise team, omit `permissions.allow`, `permissions.ask`, and `permissions.deny` from the enterprise file and set them only in the team file, as in the example configuration.

## Testing a settings change

Test with accounts that represent the team memberships affected by your change.

1. Choose test accounts that cover each kind of user affected by the change. For the example configuration, you would choose a user who isn't in a mapped enterprise team, a member of `copilot-pilot`, and a member of both `copilot-pilot` and `platform-eng`.
1. For each test account, write down the effective settings you expect, using the examples in this article as a model. Note which operations should run without a prompt, require approval, or be blocked.
1. Before you commit, check whether your change adds any values to the enterprise `{% data variables.copilot.managed_setting_file %}` file, including empty lists or `overridable` defaults. Confirm that each value is intended for users who don't receive a team value for that key.
1. Commit and push the files to the default branch of your enterprise's `.github-private` repository.
1. Wait for clients to receive the change. Clients check for updated policies hourly. In {% data variables.product.prodname_vscode_shortname %}, you can force a check by running the `Developer: Sync Account Policy` command.
1. With each test account, start a session in a client that enforces granular permission rules, and confirm the behavior you wrote down. Use {% data variables.copilot.copilot_cli_short %}, the {% data variables.copilot.github_copilot_app %}, or a {% data variables.product.prodname_copilot_short %} session that uses Agent Host in {% data variables.product.prodname_vscode_shortname %}. Other {% data variables.product.prodname_vscode_shortname %} session types don't apply these rules, so testing in them can make a working configuration look broken.

   For the example configuration:

   * As the user who isn't in a mapped enterprise team, run `git log` and confirm that it behaves as it did before the change.
   * As the `copilot-pilot` member, confirm that `git status` runs without a prompt, `git log` requires approval, `git push` requires approval every time, and `rm -rf` is blocked.
   * As the member of both teams, confirm that `terraform plan` runs without a prompt.

1. If you want to apply the settings more widely after confirming the expected behavior, map the team file to more enterprise teams, or move the settings to the enterprise file to apply them to everyone.

## Further reading

* [AUTOTITLE](/copilot/reference/enterprise-administrators/enterprise-managed-settings)
* [AUTOTITLE](/copilot/how-tos/administer-copilot/manage-for-enterprise/use-managed-settings/deploy-managed-settings)
