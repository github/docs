---
title: Enabling Agent Merge automatically with pull request policies
shortTitle: Configure {% data variables.copilot.agent_merge %}
allowTitleToDifferFromFilename: true
intro: Keep pull requests across your repositories ready to merge, without each contributor having to turn on {% data variables.copilot.agent_merge %}.
versions:
  feature: copilot
contentType: how-tos
category:
  - Configure Copilot
---

## Introduction

When you enable {% data variables.copilot.agent_merge %} for a pull request, {% data variables.product.prodname_copilot_short %} watches the pull request and automatically addresses issues like failing tests, merge conflicts, code scanning alerts and code review feedback.

As a repository administrator or organization owner, you can set up a pull request policy to enable {% data variables.copilot.agent_merge %} automatically for new pull requests from an eligible user, without the user having to do anything.

You can create a policy for a single repository, or for multiple repositories in an organization. The policy sets what actions {% data variables.product.prodname_copilot_short %} will take automatically—for example, you can configure a pull request policy to automatically fix tests and merge conflicts, but leave code review comments to be addressed manually.

For more information about {% data variables.copilot.agent_merge %}, see [AUTOTITLE](/copilot/how-tos/copilot-on-github/use-copilot-agents/watch-and-fix-pull-requests).

## Prerequisites

* You don't need a {% data variables.product.prodname_copilot_short %} license yourself to set up a pull request policy.
* To create a policy for a repository, you must have admin access to the repository.
* To create a policy for an organization, you must be an organization owner.
* The policy only applies to pull requests where the repository has the **Enable automations** {% data variables.product.prodname_copilot_short %} policy enabled. It does not apply to pull requests from forks.
* The policy only applies to pull requests opened by users with access to {% data variables.copilot.copilot_in_the_cloud_short %}. It does not apply to pull requests opened by bots, which cannot have {% data variables.copilot.copilot_in_the_cloud_short %} licenses.

## Creating a pull request policy for a repository

A repository policy applies to every pull request in the repository.

{% data reusables.repositories.navigate-to-repo %}
{% data reusables.repositories.sidebar-settings %}
1. {% data reusables.user-settings.code-planning-automation %} click **Pull requests**, then click **Policies**.
1. Click **New pull request policy**.
{% data reusables.copilot.agent-merge-policy-steps %}

## Creating a pull request policy for repositories in an organization

{% data reusables.profile.access_org %}
{% data reusables.profile.org_settings %}
1. {% data reusables.user-settings.code-planning-automation %} click **Pull requests**, then click **Policies**.
1. Click **New pull request policy**.
1. Under "Target repositories," next to "Repository targeting criteria," choose which repositories the policy applies to:
   * **All repositories**: Target every repository in the organization.
   * **Selected repositories**: Choose individual repositories.
   * **Repositories matching a name**: Include or exclude repositories using `fnmatch` patterns, such as `*-service`.
   * **Matching a filter**: Target repositories by custom or system properties, such as `props.team:infra`.

   Targeting works the same way as for rulesets. See [AUTOTITLE](/organizations/managing-organization-settings/creating-rulesets-for-repositories-in-your-organization#choosing-which-repositories-to-target-in-your-organization).
{% data reusables.copilot.agent-merge-policy-steps %}

Repository administrators can see organization policies that apply to their repository, but only organization owners can edit them.

## Usage and billing

The {% data variables.product.prodname_ai_credits_short %} that {% data variables.copilot.agent_merge %} uses are charged to the pull request's author, including when a policy enables it.
