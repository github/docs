---
title: Stacked pull requests CLI commands
shortTitle: Stacked PRs CLI commands
intro: Find every command, flag, and exit code for the `gh stack` extension in {% data variables.product.prodname_cli %}.
versions:
  feature: pr-stacks
contentType: reference
category:
  - Create pull requests
---

The `gh stack` extension for {% data variables.product.prodname_cli %} creates and manages stacks of pull requests from your local repository. For an introduction to stacks, see [AUTOTITLE](/pull-requests/reference/stacked-pull-requests).

## Installation

```shell
gh extension install github/gh-stack
```

The extension requires {% data variables.product.prodname_cli %} (`gh`) version 2.90.0 or later, and Git 2.36 or later.

> [!NOTE]
> The `gh stack` extension uses your {% data variables.product.prodname_cli %} authentication. If you have not authenticated yet, run `gh auth login`.

## Updating

```shell
gh extension upgrade stack
```

## Command summary

| Command | Purpose |
|---------|---------|
| [`gh stack init`](#gh-stack-init) | Initialize a new stack in the current repository. |
| [`gh stack add`](#gh-stack-add) | Add a new branch on top of the current stack. |
| [`gh stack view`](#gh-stack-view) | View the current stack. |
| [`gh stack checkout`](#gh-stack-checkout) | Check out a stack by stack number, pull request number, pull request URL, or branch name. |
| [`gh stack modify`](#gh-stack-modify) | Interactively restructure the current stack. |
| [`gh stack unstack`](#gh-stack-unstack) | Remove a stack from local tracking and unstack it on {% data variables.product.github %}. |
| [`gh stack submit`](#gh-stack-submit) | Push all branches, then create or update pull requests and the stack on {% data variables.product.github %}. |
| [`gh stack sync`](#gh-stack-sync) | Fetch, rebase, push, and sync pull request state in a single command. |
| [`gh stack rebase`](#gh-stack-rebase) | Pull from the remote and run a cascading rebase across the stack. |
| [`gh stack push`](#gh-stack-push) | Push the active branches in the current stack to the remote. |
| [`gh stack link`](#gh-stack-link) | Link pull requests into a stack on {% data variables.product.github %} without local tracking. |
| [`gh stack merge`](#gh-stack-merge) | Merge one or more stacked pull requests at once. |
| [`gh stack switch`](#gh-stack-switch) | Interactively switch to another branch in the stack. |
| [`gh stack up`](#gh-stack-up) | Move up toward the top of the stack, away from the trunk. |
| [`gh stack down`](#gh-stack-down) | Move down toward the bottom of the stack, toward the trunk. |
| [`gh stack top`](#gh-stack-top) | Jump to the top of the stack. |
| [`gh stack bottom`](#gh-stack-bottom) | Jump to the bottom of the stack. |
| [`gh stack trunk`](#gh-stack-trunk) | Jump to the trunk branch. |
| [`gh stack alias`](#gh-stack-alias) | Create a short command alias so you can type less. |
| [`gh stack feedback`](#gh-stack-feedback) | Share feedback about the `gh stack` extension. |

## Stack management

### `gh stack init`

Initialize a new stack in the current repository.

```shell
gh stack init [flags] [branches...]
```

Initializes a new stack locally. In interactive mode (no arguments), the command prompts for a branch name and offers to use the current branch as the first layer.

When you provide explicit branch names, existing branches are adopted automatically and any missing branches are created. The trunk defaults to the repository's default branch unless you override it with `--base`.

Branches checked out in other worktrees can be adopted. If the final branch is already checked out elsewhere, `init` leaves your current checkout unchanged and reports the owning worktree instead.

The command enables `git rerere` automatically, so that conflict resolutions are remembered across rebases.

| Flag | Description |
|------|-------------|
| `-b, --base <branch>` | Trunk branch for the stack (defaults to the repository's default branch) |

**Examples:**

```shell
# Interactive — prompts for branch names
gh stack init

# Non-interactive — specify first branch upfront
gh stack init feature-auth

# Use a different trunk branch
gh stack init --base develop feature-auth

# Adopt or create multiple branches at once
gh stack init feature-auth feature-api feature-ui
```

### `gh stack add`

Add a new branch on top of the current stack.

```shell
gh stack add [flags] [branch]
```

For an existing stack, creates a new branch at the current HEAD, adds it to the top of the stack, and checks it out. You must run this command while on the topmost branch of a stack. If you do not provide a branch name, the command prompts for one.

If the branch name you provide is already checked out in another worktree, `add` adopts the existing branch without switching either checkout. The commit and stage shortcuts `-m`, `-A`, and `-u` are incompatible with that kind of adoption, and the command fails before staging anything or changing stack membership.

When you run the command interactively from a branch that is not part of a stack, `add` offers to initialize a new stack instead. The branch name you supply, or the auto-generated name, becomes the first layer. If you don't supply a name, the standard `init` prompts are used.

You can optionally stage changes and create a commit as part of the `add` flow. When you provide `-m` without an explicit branch name, the branch name is generated automatically in date and slug format, such as `03-24-add_login`.

| Flag | Description |
|------|-------------|
| `-A, --all` | Stage all changes, including untracked files. Requires `-m`. |
| `-u, --update` | Stage changes to tracked files only. Requires `-m`. |
| `-m, --message <string>` | Create a commit with this message before creating the branch |

> [!NOTE]
> `-A` and `-u` are mutually exclusive.

**Examples:**

```shell
# Create a branch by name
gh stack add api-routes

# Prompt for a branch name interactively
gh stack add

# Stage all changes, commit, and auto-generate the branch name
gh stack add -Am "Add login endpoint"

# Stage only tracked files, commit, and auto-generate the branch name
gh stack add -um "Fix auth bug"

# Commit already-staged changes and auto-generate the branch name
gh stack add -m "Add user model"

# Stage all changes, commit, and use an explicit branch name
gh stack add -Am "Add tests" test-layer

# Stage only tracked files, commit, and use an explicit branch name
gh stack add -um "Update docs" docs-layer
```

### `gh stack view`

View the current stack.

```shell
gh stack view [flags]
```

Shows all branches in the stack, their ordering, pull request links, and the most recent commit with a relative timestamp. By default, the command opens a full-screen view in an interactive terminal and prints static output in a non-interactive terminal. The `--short` and `--json` flags print directly to standard output in either environment.

| Flag | Description |
|------|-------------|
| `-s, --short` | Compact one-line-per-branch output |
| `--json` | Output stack data as JSON |

**Examples:**

```shell
gh stack view
gh stack view --short
gh stack view --json
```

In text output, stack references use OSC 8 hyperlinks when the terminal supports them. Otherwise, the full URL is shown for copy and paste. Stack links open the repository's `/stack/NUMBER` page, and stacks that are confirmed missing or removed are left unlinked. Set `GH_STACK_HYPERLINKS=1` or `GH_STACK_HYPERLINKS=0` to override terminal detection.

Interactive screens keep labels compact. In `view` and `submit`, click `#N` to open its page. In the `checkout` picker and the `merge` wizard, use your terminal's hyperlink gesture. These inline views keep plain numbers when terminal hyperlinks are unavailable. The environment variable controls OSC 8 links, not clicks handled by the application in `view` and `submit`. JSON output is unchanged.

### `gh stack checkout`

Check out a stack by its stack number, a pull request number, a pull request URL, or a branch name.

```shell
gh stack checkout [<stack-number> | <pr-number> | <pr-url> | <branch>]
```

| Flag | Description |
|------|-------------|
| `--print-path` | Print the target worktree's absolute path. Requires an explicit target and never prompts. |

For a target that is checked out in another worktree, `--print-path` prints that worktree's path without changing either checkout. For a target that is not checked out anywhere, the command checks out the branch in the current worktree before printing its path. Without the flag, trying to check out a target that's occupied elsewhere is an error that includes a path diagnostic, rather than a successful switch. See [Navigation](#navigation) for details on the output contract.

A bare number is interpreted first as a stack or pull request number. These are repository-scoped identifiers shown in the {% data variables.product.github %} UI. If nothing matches the number, it is tried as a branch name.

When you reference a remote stack, the command fetches the stack on {% data variables.product.github %}, pulls the branches, and sets up the stack locally. If the stack already exists locally and matches, the command switches to the branch. If the local and remote stacks have different compositions, you are prompted to resolve the conflict.

When you provide a branch name, the command checks locally tracked stacks first. If the branch is not tracked locally, the command looks for the branch on remote stacks and pulls down the matching stack. If more than one stack matches, use a stack or pull request number to choose one explicitly.

When you run the command without arguments in an interactive terminal, it first checks whether the current branch belongs to a stack on the remote that is not tracked locally, and offers to check it out. If there is no unique match, or you decline, it opens a searchable picker listing every stack available to you, both the stacks tracked locally and the stacks that exist only on {% data variables.product.github %}. Each row shows the stack number, its bottom and top branch, base branch, a status bar summarizing how many of its pull requests are merged, open, closed, or not yet pushed, and whether the stack is available locally or only on the remote. Filter with the **All**, **Local**, and **Remote** tabs, or type `/` to search. Fully merged stacks are omitted. Selecting a remote-only stack clones it locally before switching to it.

**Examples:**

```shell
# Check out a stack by its stack number
gh stack checkout 7

# Check out a stack by pull request number
gh stack checkout 42

# Check out a stack by pull request URL
gh stack checkout https://github.com/owner/repo/pull/42

# Check out a stack by branch name
gh stack checkout feature-auth

# Interactive — pick from all available stacks (local and remote)
gh stack checkout
```

### `gh stack modify`

Interactively restructure the current stack.

```shell
gh stack modify [flags]
```

Opens an interactive terminal UI for restructuring a stack. All changes are staged in the interface and applied together when you press <kbd>Ctrl</kbd>+<kbd>S</kbd>. You cannot modify branches from merged pull requests.

| Flag | Description |
|------|-------------|
| `--continue` | Continue after resolving conflicts |
| `--abort` | Abort the modify session and restore the stack to its state before you ran the command |

**Preconditions**

The command checks these conditions before opening the interface:

1. You must have an active stack checked out locally.
1. Your working tree must be clean, with no uncommitted changes.
1. No rebase is in progress.
1. No pull request in the stack is queued for merge.
1. Commit history must be linear, with no merge commits and no diverged branches.
1. Every worktree needed by the staged actions, and by the branches that survive the cascade, must be clean and free of other Git operations.

Stack branches can be distributed across worktrees. Renames run in the branch's own worktree. Fold-down cherry-picks run in the receiving branch's worktree. Cascading rebases run each branch in its own worktree. A branch that isn't checked out anywhere uses the worktree you ran `modify` from, and inserted branches are created as refs without new worktrees. Dropped and folded branches, and their worktrees, are preserved. The trunk branch is only read, so unrelated or untouched source worktrees don't need to be clean.

**Operations**

| Operation | Key | Effect |
|-----------|-----|--------|
| Drop | <kbd>x</kbd> | Remove branch and its commits from the stack. The local branch and associated pull request are preserved. |
| Fold down | <kbd>d</kbd> | Absorb commits into the branch below, toward the trunk. The folded branch is removed from the stack. |
| Fold up | <kbd>u</kbd> | Absorb commits into the branch above, away from the trunk. The folded branch is removed from the stack. |
| Insert below | <kbd>i</kbd> | Insert a new empty branch below the cursor, toward the trunk. |
| Insert above | <kbd>I</kbd> | Insert a new empty branch above the cursor, away from the trunk. |
| Move down | <kbd>Shift</kbd>+<kbd>↓</kbd> | Reorder the branch down, toward the trunk. |
| Move up | <kbd>Shift</kbd>+<kbd>↑</kbd> | Reorder the branch up, away from the trunk. |
| Rename | <kbd>r</kbd> | Rename the branch, using an inline prompt. |
| Undo | <kbd>z</kbd> | Undo the last staged action. |

**Apply phase**

When you press <kbd>Ctrl</kbd>+<kbd>S</kbd>, the staged changes are applied by renaming branches, inserting new branches, folding or dropping branches, and running a cascading rebase to create a linear commit history with the stack state you want.

If a rebase conflict occurs, you can either:

* Resolve the conflicts, stage the files, then run `gh stack modify --continue`.
* Run `gh stack modify --abort` to abort the operation and restore the stack to its previous state.

Resolve and stage conflicts in the worktree named in the conflict message, which may be a foreign fold receiver's worktree or a rebase owner's worktree rather than the one you ran `modify` from. Both `--continue` and `--abort` can be run from any linked worktree, because they use the recorded owner rather than your current checkout. Continuing resumes any remaining structural actions as well as remaining rebases. Aborting reverses renames in their own worktrees, restores only the refs that the operation touched, and deletes only the refs it created. If a restore or a journal or catalog save fails, the recovery state is retained so you can retry.

Other worktrees are never switched to a different branch. The worktree you ran `modify` from returns to its original branch, including its new name if that branch was renamed, or to the nearest surviving branch if the original is gone. If that surviving branch is checked out elsewhere, your worktree instead keeps its preserved original branch, and the command reports the surviving branch's path. Any pending state used by `gh stack submit` is only consumed for the stack that was just modified.

**After modifying**

If you have already created a stack of pull requests on {% data variables.product.github %}, run `gh stack submit` to push the updated branches and recreate the stack. The old stack is replaced automatically.

**Examples:**

```shell
# Open the interactive modify interface
gh stack modify

# Continue after resolving a conflict
gh stack modify --continue

# Abort and restore to the previous state
gh stack modify --abort
```

### `gh stack unstack`

Remove a stack from local tracking and unstack it on {% data variables.product.github %}. This command is also available as `gh stack delete`.

```shell
gh stack unstack [<stack-number>] [flags]
```

With no argument, the command targets the active stack, which is the stack that contains the currently checked out branch. It unstacks the stack on {% data variables.product.github %} and removes local tracking.

Provide a stack number, the identifier shown in the stack UI on {% data variables.product.github %}, to unstack a specific stack. This works from anywhere in the repository, whether or not the stack is checked out locally, because the stack is unstacked directly through the {% data variables.product.github %} API. When the stack is also available locally, its local tracking is removed as well.

Pull requests that are merged, merging, or queued for merge cannot be removed from a stack on {% data variables.product.github %} and remain part of the stack. After a successful unstack, local tracking is removed even when some pull requests remain on {% data variables.product.github %}. Use `--local` to skip the remote operation and only remove local tracking.

This command is useful when you need to restructure a stack by removing a branch, inserting a branch, reordering branches, renaming branches, or making other large changes. After unstacking, use `gh stack init` to recreate the stack with the structure you want. Existing branches are adopted automatically.

| Flag | Description |
|------|-------------|
| `--local` | Only remove the stack locally, keeping it on {% data variables.product.github %} |

**Examples:**

```shell
# Unstack the current stack on GitHub and remove local tracking
gh stack unstack

# Unstack a specific stack by its number
gh stack unstack 7

# Only remove local tracking
gh stack unstack --local
```

## Remote operations

### `gh stack submit`

Push all branches, then create or update pull requests and the stack on {% data variables.product.github %}.

```shell
gh stack submit [flags]
```

Pushes all active branches together atomically before creating pull requests or setting their final bases. For pending reorders, at-risk pull requests temporarily target the trunk while branches are pushed. After creating pull requests, `submit` automatically creates a stack on {% data variables.product.github %} to link the pull requests together. If the stack already exists on {% data variables.product.github %}, for example from a previous submit, new pull requests are added to the existing stack. Atomicity applies to Git branch updates, not to pull request or stack API operations.

If every pull request in the stack has already been merged, that stack is complete and cannot be extended. In that case, `submit` automatically starts a new stack rooted at the trunk for your unmerged branches and creates it on {% data variables.product.github %}, leaving the merged stack untouched.

In an interactive terminal, `submit` opens a full-screen editor on a single screen.

* **Left panel.** Every branch without a pull request is included by default. Deselect any you do not want to submit with <kbd>Ctrl</kbd>+<kbd>X</kbd>. Because each pull request builds on the branch below it, deselecting a branch also deselects the ones stacked above it, and re-including a branch re-includes the ones below it that it depends on. Branches that already have a pull request, whether open, draft, queued, or merged, are shown for context but are locked. Edit those on the web.
* **Right panel.** For the focused branch, draft the title and description, and choose whether the pull request opens ready for review or as a draft. The description is pre-filled from your repository's pull request template or commits, with a markdown preview. To edit the description in an external editor, press <kbd>Ctrl</kbd>+<kbd>E</kbd>. The extension uses the first nonempty value from the `GH_EDITOR`, `VISUAL`, and `EDITOR` environment variables, in that order. If none is set, it uses `vi` if available on your `PATH`. Focusing a locked branch shows a read-only card with a link to its pull request. Press <kbd>o</kbd> to open it in the browser.

Press <kbd>Ctrl</kbd>+<kbd>S</kbd> to submit all included pull requests at once. The editor supports both keyboard and mouse input. Pass `--auto`, or run the command in a non-interactive terminal such as CI, to skip the editor and use automatically generated titles.

If the branches already have open pull requests but no stack exists on {% data variables.product.github %}, you have the option to link the pull requests into a stack with <kbd>Ctrl</kbd>+<kbd>B</kbd>.

In the editor, new pull requests default to ready for review. You can flip any pull request to draft with the toggle. With `--auto`, new pull requests are created as drafts unless you pass `--open`.

| Flag | Description |
|------|-------------|
| `--auto` | Skip the editor and use automatically generated pull request titles |
| `--open` | Create new pull requests as ready for review instead of drafts, and mark existing pull requests as ready for review |
| `--remote <name>` | Remote to push to (defaults to the automatically detected remote) |
| `--no-atomic` | Allow partial branch updates |

**Examples:**

```shell
gh stack submit
gh stack submit --auto
gh stack submit --open
```

### `gh stack sync`

Fetch, rebase, push, and sync pull request state in a single command.

```shell
gh stack sync [flags]
```

Synchronizes the entire stack.

1. **Fetch.** Fetches the latest changes from `origin`.
1. **Reconcile the remote stack.** Mirrors the stack on {% data variables.product.github %} locally. When pull requests have been added to the stack on {% data variables.product.github %}, so that the remote is ahead of your local stack, their branches are pulled down and appended to your local stack automatically. When the local and remote stacks have genuinely diverged, for example because you added a branch locally while different pull requests were added to the stack on {% data variables.product.github %}, you are prompted to resolve the difference. See [Diverged stacks](#diverged-stacks). In a non-interactive terminal, a divergence aborts the sync, and nothing is pushed or updated.
1. **Fast-forward trunk.** Fast-forwards the trunk branch to match the remote. This step is skipped if the branches have diverged.
1. **Cascade rebase.** Rebases all stack branches onto their updated parents, but only if trunk moved. If a conflict is detected, all branches are restored to their original state, and you are advised to run `gh stack rebase` to resolve conflicts interactively.
1. **Push.** Pushes all branches atomically by default, using `--force-with-lease` if a rebase occurred.
1. **Sync pull requests.** Syncs pull request state from {% data variables.product.github %} and reports the status of each pull request.
1. **Sync the stack.** Links the stack's open pull requests into a stack on {% data variables.product.github %}, creating the remote stack object if it does not exist yet, or updating it if it is partially formed. This only happens when two or more pull requests exist. Sync never opens pull requests. Use `gh stack submit` for that.
1. **Prune.** In interactive terminals, prompts you to delete local branches for merged pull requests. Use `--prune` to prune automatically.

A clean remote-ahead update, where pull requests are added on top of your local stack, is pulled down automatically without prompting, so `sync` is safe to run in automation. Sync only prompts when the stacks have truly diverged, or before it removes the commits of an unmerged base. See [Retargeted stacks](#retargeted-stacks).

#### Retargeted stacks

When a stack's base branch is deleted, {% data variables.product.github %} moves the stack onto a new base but does not rebase its branches. `sync` and `rebase` rebase the stack onto that base, keep its stack and pull request numbers, and drop the old base's commits.

If the old base did not merge into the new base, the commands ask before dropping its commits. In a non-interactive terminal, pass `--accept-base-change`. Until the stack is rebased, `push` and `submit` stop, and `view` reports the new base.

#### Diverged stacks

When neither stack is a clean prefix of the other, for example because you added a branch locally while separate pull requests were added to the same stack on {% data variables.product.github %}, sync cannot merge the two automatically. In an interactive terminal, it offers three choices.

* **Use the remote stack as the source of truth.** Replaces your local stack composition with the remote's, pulling any missing branches. If you were on a branch that the remote stack no longer contains, you are moved to the nearest surviving branch. This requires a clean working state with no uncommitted changes.
* **Unstack on {% data variables.product.github %} and keep local.** Unstacks eligible pull requests and stops the sync without changing local branches or their order. Merged pull requests may remain in the old stack. Recreate the active stack with `gh stack submit`, running `gh stack modify` first if you want to change its structure. If unmerged pull requests remain stacked, the local association is kept and the command reports a conflict. Unlike `sync`, `submit` also creates pull requests for branches you have not submitted yet.
* **Cancel.** Aborts the sync without pushing branches or updating any pull requests.

In a non-interactive terminal, a divergence aborts the sync, exiting successfully, without pushing branches or updating pull requests. Resolve it by unstacking and recreating the stack.

| Flag | Description |
|------|-------------|
| `--remote <name>` | Remote to fetch from and push to (defaults to the automatically detected remote) |
| `--prune` | Delete local branches for merged pull requests |
| `--accept-base-change` | Rebase onto a base that {% data variables.product.github %} retargeted the stack to, even if the old base did not merge |
| `--no-atomic` | Allow partial branch updates |

**Examples:**

```shell
gh stack sync

# Sync and automatically prune merged branches
gh stack sync --prune
```

### `gh stack rebase`

Pull from the remote and run a cascading rebase across the stack.

```shell
gh stack rebase [flags] [branch]
```

Fetches the latest changes from `origin`, then ensures each branch in the stack has the tip of the previous layer in its commit history. Branches are rebased in order, from the trunk upward.

If a branch's pull request has been merged, the rebase automatically switches to `--onto` mode to correctly replay commits on top of the merge target.

Merged pull request heads are cached separately from local branch tips, so a stale or deleted local merged branch does not determine which commits to replay. Both `rebase` and `sync` validate the cutoff against the child's history, including recorded bases and reflog fork points when the parent was rewritten or the child was already restacked. Older stacks acquire missing pull request head metadata when {% data variables.product.github %} can provide it.

If no safe cutoff can be established, the command stops with guidance to rebase the affected branch manually. This does not automatically reconcile diverged active branches, and `--no-trunk` still skips fetching.

If a rebase conflict occurs, the operation pauses and prints the conflicted files with line numbers. Resolve the conflicts, stage them with `git add`, then continue with `--continue`. To undo the entire rebase, use `--abort` to restore all branches to their state before the rebase.

| Flag | Description |
|------|-------------|
| `--downstack` | Only rebase branches from the trunk to the current branch |
| `--upstack` | Only rebase branches from the current branch to the top |
| `--no-trunk` | Skip the trunk. Only rebase stack branches onto each other, with no fetch and no trunk rebase. |
| `--accept-base-change` | Rebase onto a base that {% data variables.product.github %} retargeted the stack to, even if the old base did not merge. See [Retargeted stacks](#retargeted-stacks). |
| `--continue` | Continue the rebase after resolving conflicts |
| `--abort` | Abort the rebase and restore all branches to their state before the rebase |
| `--remote <name>` | Remote to fetch from (defaults to the automatically detected remote) |
| `--committer-date-is-author-date` | Set the committer date to the author date during the rebase. Alias: `--preserve-dates`. |

Date-preserving rebases explicitly use Git's merge backend, so the setting persists across conflicts. `--continue` reuses the native rebase settings that were saved when the rebase started, and doesn't resend start-only date options.

| Argument | Description |
|----------|-------------|
| `[branch]` | Target branch (defaults to the current branch) |

**Examples:**

```shell
# Rebase the entire stack
gh stack rebase

# Only rebase branches below the current one
gh stack rebase --downstack

# Only rebase branches above the current one
gh stack rebase --upstack

# Rebase stack branches without pulling from or rebasing with trunk
gh stack rebase --no-trunk

# After resolving a conflict
gh stack rebase --continue

# Abort rebase and restore everything
gh stack rebase --abort

# Rebase and preserve committer date as author date
gh stack rebase --committer-date-is-author-date
```

### `gh stack push`

Push the active branches in the current stack to the remote.

```shell
gh stack push [flags]
```

Pushes every active branch, excluding merged and queued branches, in a single atomic `git push`, using an explicit per-branch `--force-with-lease` check. All branch updates succeed or fail together. Use `--no-atomic` to allow partial branch updates. A failed atomic push is never retried non-atomically. This command does not create or update pull requests. Use `gh stack submit` for that.

| Flag | Description |
|------|-------------|
| `--remote <name>` | Remote to push to (defaults to the automatically detected remote) |
| `--no-atomic` | Allow partial branch updates |

**Examples:**

```shell
gh stack push
gh stack push --no-atomic
gh stack push --remote upstream
```

### `gh stack link`

Link pull requests into a stack on {% data variables.product.github %} without local tracking.

```shell
gh stack link [flags] <stack-number | branch-or-pr> <branch-or-pr> [...]
```

Creates or updates a stack on {% data variables.product.github %} from branch names or pull request numbers and URLs. This command does not create or modify any local tracking state. It is designed for people who manage branches with other tools locally, such as Jujutsu, Sapling, or git-town, and want to open a stack of pull requests. See [AUTOTITLE](/pull-requests/reference/use-other-tools-with-stacked-pull-requests).

You provide arguments in stack order, from bottom to top. Branch arguments are pushed to the remote automatically and atomically before pull requests are created or looked up. For branches that already have open pull requests, those pull requests are used. For branches without pull requests, new pull requests are created automatically with the correct base branch chaining. Existing pull requests whose base branch does not match the expected chain are corrected automatically.

If the pull requests are not yet in a stack, a new stack is created. If some of the pull requests are already in a stack, the existing stack is updated to include the new pull requests. Existing pull requests are never removed from a stack, because the update is additive only.

To grow an existing stack without listing its pull requests again, pass a stack number, the number shown in the stack UI on {% data variables.product.github %}, as the first argument. The remaining arguments are appended to the top of that stack. Arguments already in the stack are skipped, and arguments that belong to a different stack are rejected. Because stack and pull request numbers never overlap, a numeric first argument is treated as a stack only when it matches an existing stack. Otherwise it is treated as a pull request or branch.

| Flag | Description |
|------|-------------|
| `--base <branch>` | Base branch for the bottom of the stack (defaults to the repository's default branch). This flag is ignored when you add to an existing stack. |
| `--open` | Mark new and existing pull requests as ready for review |
| `--remote <name>` | Remote to push to (defaults to the automatically detected remote) |
| `--no-atomic` | Allow partial branch updates |

**Examples:**

```shell
# Link branches into a stack (pushes, creates pull requests, creates stack)
gh stack link feature-auth feature-api feature-ui

# Link existing pull requests by number
gh stack link 10 20 30

# Link existing pull requests by URL
gh stack link https://github.com/owner/repo/pull/10 https://github.com/owner/repo/pull/20

# Add branches to an existing stack of pull requests
gh stack link 42 43 feature-auth feature-ui

# Append to the top of an existing stack by its stack number, with no need
# to list the pull requests already in stack 7 again
gh stack link 7 48 feature-ui

# Use a different base branch and mark pull requests as ready for review
gh stack link --base develop --open feat-a feat-b feat-c
```

### `gh stack merge`

Merge one or more stacked pull requests at once.

```shell
gh stack merge [<stack-number> | <pr-number>]
```

Merges every pull request in the stack, up to and including the pull request you choose, into the base branch. The merge is a single, all-or-nothing operation. If any pull request cannot be merged, none of them are merged.

With no argument, the command uses the active local stack. Provide a stack number to merge a stack that you do not have checked out, which is a purely remote operation, or provide a pull request number to merge directly up to that pull request.

In an interactive terminal, the command prompts you to choose which pull requests to merge, pick the merge method, and confirm. In a non-interactive terminal, or when you use `--yes`, the whole stack, or everything up to the pull request you specify, is merged without prompting, using the merge method you last used unless you specify one.

Only basic pull request state is checked before merging. Each pull request must be open and must not be a draft. {% data variables.product.github %} evaluates branch protection and repository rules when the merge runs, and any failure is reported back to you.

> [!NOTE]
> You cannot bypass merge requirements when you merge stacked pull requests.

If the base branch uses a merge queue, the stack is added to the queue instead of being merged directly. The queue chooses the merge method, so the prompt skips the merge method step, and the `--merge-method`, `--squash`, `--rebase`, and `--merge` flags are ignored with a warning. The pull requests you select are added to the queue together, but they merge as the queue processes them, so they can land in separate groups rather than all at once.

| Flag | Description |
|------|-------------|
| `--merge-method <method>` | Merge method to use: `merge`, `squash`, or `rebase` |
| `--merge`, `--squash`, `--rebase` | Shorthands for the corresponding merge method |
| `-y, --yes` | Merge without prompting for confirmation |

**Examples:**

```shell
# Merge the current stack, choosing pull requests interactively
gh stack merge

# Merge a stack you do not have checked out, by stack number
gh stack merge 7

# Merge everything up to and including pull request 42
gh stack merge 42

# Merge the whole current stack without prompting, squashing commits
gh stack merge --yes --squash
```

## Navigation

Navigation commands move you between branches in the current stack without having to remember branch names. The bottom of the stack is the branch closest to the trunk, and the top is the branch furthest from it. `up` moves away from the trunk, and `down` moves toward it.

All navigation commands clamp to the bounds of the stack. Moving up from the top, or down from the bottom, does nothing and displays a message.

`up`, `down`, `top`, `bottom`, `trunk`, and `checkout` with an explicit target all support `--print-path`. For a target checked out in another worktree, the command prints that worktree's path without switching to it. For a target that isn't checked out anywhere, the command checks it out in the worktree you ran it from, then prints that worktree's path. If the target is already checked out in the current worktree, the command prints the current worktree's root.

When you use `--print-path` successfully, standard output contains only the raw absolute path followed by a single newline. Diagnostics are written to standard error, and a failed or ambiguous target produces no standard output at all; `--print-path` never prompts. Without the flag, navigating to a branch that's checked out elsewhere fails and reports that branch's path. If you wrap `gh stack` in a shell function to `cd` into the printed path, check the command's exit status first, quote the path, and avoid `eval`.

### `gh stack switch`

Interactively switch to another branch in the stack.

```shell
gh stack switch
```

Shows an interactive picker listing all branches in the current stack, ordered from top, furthest from the trunk, to bottom, closest to the trunk, with their position number. Select a branch to check it out.

This command requires an interactive terminal.

**Examples:**

```shell
gh stack switch
#    → Select a branch in the stack to switch to
#      5. frontend
#      4. api-endpoints
#      3. auth-layer
#      2. db-schema
#      1. config-setup
```

### `gh stack up`

Move up toward the top of the stack, away from the trunk.

```shell
gh stack up [n]
```

Moves up `n` branches, defaulting to 1. If you are on the trunk branch, `up` moves to the first stack branch.

**Examples:**

```shell
# Move up one layer
gh stack up

# Move up three layers
gh stack up 3
```

### `gh stack down`

Move down toward the bottom of the stack, toward the trunk.

```shell
gh stack down [n]
```

Moves down `n` branches, defaulting to 1.

**Examples:**

```shell
# Move down one layer
gh stack down

# Move down two layers
gh stack down 2
```

### `gh stack top`

Jump to the top of the stack.

```shell
gh stack top
```

Checks out the branch furthest from the trunk.

### `gh stack bottom`

Jump to the bottom of the stack.

```shell
gh stack bottom
```

Checks out the branch closest to the trunk.

### `gh stack trunk`

Jump to the trunk branch.

```shell
gh stack trunk
```

Checks out the trunk branch of the current stack, such as `main`. You must be on a branch that is part of a stack.

## Utilities

### `gh stack alias`

Create a short command alias so you can type less.

```shell
gh stack alias [flags] [name]
```

Installs a small wrapper script into `~/.local/bin/` that forwards all arguments to `gh stack`. The default alias name is `gs`, but you can choose any name by passing it as an argument. After setup, you can run `gs push` instead of `gh stack push`.

On Windows, automatic alias creation is not supported. The command prints manual instructions for creating a batch file or PowerShell function.

| Flag | Description |
|------|-------------|
| `--remove` | Remove an alias you created previously |

**Examples:**

```shell
# Create the default alias (gs), so that "gs push" and "gs view" both work
gh stack alias

# Create a custom alias
gh stack alias gst

# Remove an alias
gh stack alias --remove
gh stack alias --remove gst
```

### `gh stack feedback`

Share feedback about the `gh stack` extension.

```shell
gh stack feedback [title]
```

Opens a discussion in the [gh-stack repository](https://github.com/github/gh-stack) so you can submit feedback. You can optionally provide a title for the discussion post.

**Examples:**

```shell
gh stack feedback
gh stack feedback "Support for reordering branches"
```

## Worktree support

`gh stack` works across linked Git worktrees in the same clone.

All linked worktrees share one `gh-stack` state directory and recovery journal, stored under the repository's common directory. Native Git state, such as `HEAD`, the index, and in-progress rebase or cherry-pick markers, stays local to each worktree. Mutating commands are serialized across the whole clone, but read-only commands such as `gh stack view` remain available while a mutation runs in another worktree.

Nonconflicting legacy catalogs migrate to the current format automatically, and the original files are preserved. Catalogs with conflicting definitions require manual reconciliation. Complete any in-progress legacy recovery in its original worktree before migrating, and don't mix old and new catalog versions in the same clone.

`gh stack rebase` and `gh stack sync` automatically update the branches of any affected worktree that is clean, meaning it has no uncommitted changes, no other Git operation in progress, and is otherwise unchanged. They block updates to worktrees that are dirty, busy, missing, or have changed unexpectedly. Neither command stashes your changes automatically, or creates or removes worktrees for you.

For commands that share a recovery journal, `--continue` and `--abort` operate on the worktree recorded in the journal, not the worktree you run the command from. If recovery fails partway through, the operation's state is retained so you can retry.

For repositories created with `git init --separate-git-dir`, `gh stack` supports invocation from the main worktree, and from linked worktrees that have an absolute or relative `core.worktree` backlink to the main worktree, including settings stored in the main worktree's `config.worktree` file. The one unsupported configuration is invoking `gh stack` from a linked worktree that has no backlink to the main worktree. If an operation requires access to that worktree and can't find it, the operation fails with guidance on how to proceed; worktrees unaffected by the missing backlink continue to work normally. `gh stack` never uses a Git administration directory as a checkout destination.

## Environment variables

| Variable | Values | Description |
|----------|--------|-------------|
| `GH_STACK_NO_ATOMIC` | Any non-empty value | Disables atomic pushes for `push`, `submit`, `sync`, and `link`, which allows partial branch updates. Set to `1` to opt out. An explicit `--no-atomic=false` overrides the environment variable. |
| `GH_STACK_THEME` | `auto` (default), `light`, `dark` | Controls the color palette of the interactive screens for `submit`, `modify`, and `view`, and all colored command output. Colors adapt to your terminal background automatically. Set this variable to force the light or dark palette, and the matching canvas, when a terminal does not report its background, which can happen in some SSH or `tmux` setups. |
| `GH_STACK_BACKGROUND` | `github` (default), `terminal` | Controls whether the full-screen screens for `submit`, `modify`, and `view` paint the {% data variables.product.github %} canvas (`#0d1117` on dark terminals, `#ffffff` on light ones) behind themselves. Painting requires a truecolor terminal. Terminal colors are restored when the screen closes and while `$EDITOR` is open. Set to `terminal` to keep your terminal's own background and text colors. |
| `GH_STACK_HYPERLINKS` | `0`, `1` | Disables or enables OSC 8 hyperlinks for pull request and stack references when terminal detection is incorrect. Text output falls back to full URLs, and compact interactive screens keep plain labels. Does not control clicks handled by the application in `view` and `submit`. |
| `GH_STACK_NO_UPDATE_NOTIFIER` | Any non-empty value | Disables `gh stack`'s background update checks and upgrade notices. For example, set this variable in automation that requires quiet standard error output. |

```shell
# Force the light palette for one command
GH_STACK_THEME=light gh stack view

# Keep the terminal's own background in full-screen screens
GH_STACK_BACKGROUND=terminal gh stack submit
```

## Exit codes

| Code | Meaning |
|------|---------|
| 0 | Success |
| 1 | Generic error |
| 2 | Not in a stack, or stack not found |
| 3 | Rebase conflict |
| 4 | {% data variables.product.github %} API failure |
| 5 | Invalid arguments or flags |
| 6 | Disambiguation required, because the branch belongs to multiple stacks |
| 7 | Rebase already in progress |
| 8 | Stack is locked by another process |
| 9 | Stacked pull requests are not enabled for this repository |
| 10 | Modify session interrupted, and recovery is required |

## Further reading

* [AUTOTITLE](/pull-requests/reference/stacked-pull-requests)
* [AUTOTITLE](/pull-requests/how-tos/create-pull-requests/creating-stacked-pull-requests)
* [AUTOTITLE](/pull-requests/how-tos/create-pull-requests/managing-stacked-pull-requests)
* [AUTOTITLE](/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-stacked-pull-requests)
