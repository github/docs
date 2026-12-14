---
title: Pushing commits to a remote repository
intro: Use `git push` to push commits made on your local branch to a remote repository.
redirect_from:
  - /articles/pushing-to-a-remote
  - /articles/pushing-commits-to-a-remote-repository
  - /github/using-git/pushing-commits-to-a-remote-repository
  - /github/getting-started-with-github/pushing-commits-to-a-remote-repository
  - /github/getting-started-with-github/using-git/pushing-commits-to-a-remote-repository
versions:
  fpt: '*'
  ghes: '*'
  ghec: '*'
shortTitle: Push commits to a remote
category:
  - Work with Git
---
## About `git push`

The `git push` command takes two arguments:

* A remote name, for example, `origin`
* A branch name, for example, `main`

For example:

```shell
git push REMOTE-NAME BRANCH-NAME
```

As an example, you usually run `git push origin main` to push your local changes
to your online repository.

## Renaming branches

To rename a branch, you'd use the same `git push` command, but you would add
one more argument: the name of the new branch. For example:

```shell
git push REMOTE-NAME LOCAL-BRANCH-NAME:REMOTE-BRANCH-NAME
```

This pushes the `LOCAL-BRANCH-NAME` to your `REMOTE-NAME`, but it is renamed to `REMOTE-BRANCH-NAME`.

## Dealing with "non-fast-forward" errors

If your local copy of a repository is out of sync with, or "behind," the upstream
repository you're pushing to, you'll get a message saying `non-fast-forward updates were rejected`.
This means that you must retrieve, or "fetch," the upstream changes, before
you are able to push your local changes.

For more information on this error, see [AUTOTITLE](/get-started/using-git/dealing-with-non-fast-forward-errors).

{% ifversion secret-scanning-push-protection-for-users %}

## Resolving blocked commits

To maintain the security of the repository you're pushing to, {% data variables.product.github %}'s push protection automatically protects you from accidentally committing secrets to public repositories on {% data variables.product.prodname_dotcom_the_website %}. Exposed secrets can pose serious security risks to your repository and your supply chain.
If {% data variables.product.github %} detects that the commit you're attempting to push contains a supported secret, it blocks the push. In order to resolve the block, you should either:

* **Remove the secret** from your commit(s). For more information, see [Resolving a blocked push](/code-security/how-tos/secure-your-secrets/work-with-leak-prevention/push-protection-on-the-command-line#resolving-a-blocked-push).
* **Follow the provided URL** to see options to allow the push. For more information, see [Bypassing push protection](/code-security/how-tos/secure-your-secrets/work-with-leak-prevention/push-protection-on-the-command-line#bypassing-push-protection).

To learn more about push protection, see [AUTOTITLE](/code-security/how-tos/secure-your-secrets/prevent-future-leaks/manage-user-push-protection).

{% endif %}

{% ifversion sha256-repositories %}

## Dealing with hash algorithm mismatch errors

Each repository uses either the SHA-1 or the SHA-256 hash algorithm. Git can't push or fetch between repositories that use different algorithms. If you try, you'll see one of these errors:

* `fatal: the receiving end does not support this repository's hash algorithm`
* `fatal: mismatched algorithms: client sha1; server sha256`

You can't change a repository's hash algorithm. To fix the error, create a new repository that uses the matching algorithm:

* If you're pushing a local repository to a new repository on {% data variables.product.github %}, check your local repository's algorithm before creating the new repository by running `git rev-parse --show-object-format`. Select the same algorithm when you create the new repository. If you create the repository by running `gh repo create` with the `--source` and `--push` options in {% data variables.product.prodname_cli %} version 2.107.0 or later, {% data variables.product.prodname_cli %} uses your local repository's algorithm, adds the new repository as a remote, and pushes your commits. Otherwise, add the new repository as a remote and push your branch. Replace `NEW-REMOTE-NAME` and `NEW-REMOTE-URL` with the name and URL of the new remote, and replace `BRANCH-NAME` with your branch name:

  
* If you're fetching into a local repository that you created with `git init`, such as in a script, create the repository with the remote repository's algorithm instead. For example, to fetch from a SHA-256 repository, use `git init --object-format=sha256`.
* If you cloned an empty SHA-256 repository with a version of Git older than 2.41, your local repository uses SHA-1. Upgrade Git, then clone the repository again into a new directory. If you already made commits, copy your files into the new clone and commit them again. This creates new commit history and doesn't preserve your original commits.

For more information, see [AUTOTITLE](/repositories/creating-and-managing-repositories/about-repositories#about-sha-256-repositories).

{% endif %}

## Pushing tags

By default, and without additional parameters, `git push` sends all matching branches
that have the same names as remote branches.

To push a single tag, you can issue the same command as pushing a branch:

```shell
git push REMOTE-NAME TAG-NAME
```

To push all your tags, you can type the command:

```shell
git push REMOTE-NAME --tags
```

## Deleting a remote branch or tag

The syntax to delete a branch is a bit arcane at first glance:

```shell
git push REMOTE-NAME :BRANCH-NAME
```

Note that there is a space before the colon. The command resembles the same steps
you'd take to rename a branch. However, here, you're telling Git to push _nothing_
into `BRANCH-NAME` on `REMOTE-NAME`. Because of this, `git push` deletes the branch
on the remote repository.

## Remotes and forks

You might already know that [you can "fork" repositories](https://guides.github.com/overviews/forking/) on GitHub.

When you clone a repository you own, you provide it with a remote URL that tells
Git where to fetch and push updates. If you want to collaborate with the original
repository, you'd add a new remote URL, typically called `upstream`, to
your local Git clone:

```shell
git remote add upstream THEIR_REMOTE_URL
```

Now, you can fetch updates and branches from _their_ fork:

```shell
git fetch upstream
# Grab the upstream remote's branches
> remote: Counting objects: 75, done.
> remote: Compressing objects: 100% (53/53), done.
> remote: Total 62 (delta 27), reused 44 (delta 9)
> Unpacking objects: 100% (62/62), done.
> From https://{% data variables.product.product_url %}/OCTOCAT/REPO
>  * [new branch]      main     -> upstream/main
```

When you're done making local changes, you can push your local branch to GitHub
and [initiate a pull request](/pull-requests/reference/pull-requests).

For more information on working with forks, see [AUTOTITLE](/pull-requests/how-tos/work-with-forks/syncing-a-fork).

## Further reading

* [The "Remotes" chapter from the "Pro Git" book](https://git-scm.com/book/en/v2/Git-Basics-Working-with-Remotes)
* [`git remote` main page](https://git-scm.com/docs/git-remote.html)
* [AUTOTITLE](/get-started/git-basics/git-cheatsheet)
* [AUTOTITLE](/get-started/git-basics/git-workflows)
* [Git Handbook](https://guides.github.com/introduction/git-handbook/){% ifversion fpt or ghec %}
* [AUTOTITLE](/get-started/using-git/troubleshooting-the-2-gb-push-limit){% endif %}
