---
title: About .github directories and repositories
shortTitle: .github locations
intro: 'Configure repository features and share selected defaults across repositories by using `.github` locations.'
allowTitleToDifferFromFilename: true
versions:
  fpt: '*'
  ghec: '*'
  ghes: '*'
contentType: concepts
category:
  - Customize and configure a repository
---

## About `.github` locations

{% data variables.product.github %} and other tools use files in locations named `.github` to configure repository features and share information. These locations have different purposes:

* A directory named `.github` stores files for an individual repository.
* A repository named `.github` belongs to a personal account or organization and can provide selected defaults or shared resources.
* An organization's repository named `.github-private` can provide a member-only organization profile{% ifversion copilot %} and store {% data variables.product.prodname_copilot_short %} configuration{% endif %}.

The following example shows repositories owned by the `octo-org` organization. Each repository name includes the organization name and the repository name, such as `octo-org/octo-repo`. A repository named `.github` can also contain a directory named `.github`.

```text
octo-org/octo-repo/        # A project repository
  .github/                 # A directory in octo-repo
    CONTRIBUTING.md
    workflows/
      ci.yml
octo-org/.github/          # The .github repository
  .github/                 # A directory in this repository
    CONTRIBUTING.md
  profile/
    README.md
octo-org/.github-private/  # The .github-private repository
  profile/
    README.md
```

In this example, `octo-org/octo-repo` uses its own `CONTRIBUTING.md` file. If another repository owned by `octo-org` doesn't have contributing guidelines, it can use the default file from `octo-org/.github` instead.

## The `.github` directory

You can store configuration and community files in a `.github` directory at the root of a repository. The files are part of that repository. Some features also look for files in other locations, such as the repository root or the `docs` directory.

Each feature determines which files it uses, where it looks for them, and whether it needs to be enabled. Other tools and workflows can also use files stored in `.github`. A file doesn't necessarily have an effect just because it is in this directory.

### Files and directories in `.github`

The following table lists common files and directories you can store in a repository's `.github` directory. For entries marked "Repository or account default," an eligible `.github` repository can also supply a default for other repositories owned by the account. The linked articles explain the supported locations and requirements for each feature.

| Path | Purpose | Scope | More information |
| --- | --- | --- | --- |
| `.github/README.md` | Provides information displayed on the repository's main page. | Repository | [AUTOTITLE](/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes) |
| `.github/CODEOWNERS` | Defines code owners who can be requested to review changes. | Repository | [AUTOTITLE](/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners) |
| `.github/CODE_OF_CONDUCT.md` | Describes standards for participation in the project. | Repository or account default | [AUTOTITLE](/communities/setting-up-your-project-for-healthy-contributions/adding-a-code-of-conduct-to-your-project) |
| `.github/CONTRIBUTING.md` | Provides guidelines for contributing to the project. | Repository or account default | [AUTOTITLE](/communities/setting-up-your-project-for-healthy-contributions/setting-guidelines-for-repository-contributors) |
| `.github/SUPPORT.md` | Tells people how to get help with the project. | Repository or account default | [AUTOTITLE](/communities/setting-up-your-project-for-healthy-contributions/adding-support-resources-to-your-project) |
| `.github/SECURITY.md` | Provides a security policy, including how to report vulnerabilities. | Repository or account default | [AUTOTITLE](/code-security/how-tos/report-and-fix-vulnerabilities/configure-vulnerability-reporting/add-security-policy) |
| {% ifversion accessibility-pages %} |
| `.github/ACCESSIBILITY.md` | Describes the project's accessibility information and how to report barriers. | Repository or account default | [AUTOTITLE](/communities/setting-up-your-project-for-healthy-contributions/adding-an-accessibility-page-to-your-repository) |
| {% endif %} |
| `.github/ISSUE_TEMPLATE/` | Contains issue templates, issue forms, and optional configuration for the template chooser. | Repository or account default | [AUTOTITLE](/communities/using-templates-to-encourage-useful-issues-and-pull-requests/configuring-issue-templates-for-your-repository) |
| `.github/PULL_REQUEST_TEMPLATE.md` or `.github/PULL_REQUEST_TEMPLATE/` | Provides a pull request template or a directory of templates. | Repository or account default | [AUTOTITLE](/communities/using-templates-to-encourage-useful-issues-and-pull-requests/creating-a-pull-request-template-for-your-repository) |
| `.github/DISCUSSION_TEMPLATE/` | Contains forms for discussion categories. | Repository or account default | [AUTOTITLE](/discussions/managing-discussions-for-your-community/creating-discussion-category-forms) |
| {% ifversion fpt or ghec %} |
| `.github/FUNDING.yml` | Configures the repository's sponsor button. | Repository or account default | [AUTOTITLE](/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/displaying-a-sponsor-button-in-your-repository) |
| `.github/VULNERABILITY_REPORT.yml` or `.github/VULNERABILITY_REPORT.yaml` | Customizes the form used for private vulnerability reports. This is separate from the security policy in `SECURITY.md`. | Repository or account default | [AUTOTITLE](/code-security/how-tos/report-and-fix-vulnerabilities/configure-vulnerability-reporting/configure-for-a-repository#customizing-the-vulnerability-reporting-form) |
| {% endif %} |
| `.github/dependabot.yml` or `.github/dependabot.yaml` | Configures {% data variables.product.prodname_dependabot %} version and security updates. | Repository | [AUTOTITLE](/code-security/concepts/supply-chain-security/about-the-dependabot-yml-file) |
| `.github/workflows/` | Contains {% data variables.product.prodname_actions %} workflows. | Repository; workflows can also be reused | [AUTOTITLE](/actions/concepts/workflows-and-actions/workflows) |
| `.github/release.yml` | Configures automatically generated release notes. | Repository | [AUTOTITLE](/repositories/releasing-projects-on-github/automatically-generated-release-notes) |
| `.github/secret_scanning.yml` | Automatically closes alerts for selected paths and excludes those paths from push protection. | Repository | [AUTOTITLE](/code-security/how-tos/secure-your-secrets/customize-leak-detection/exclude-folders-and-files) |
| {% ifversion copilot %} |
| `.github/copilot-instructions.md`, `.github/instructions/`, `.github/agents/`, `.github/skills/`, `.github/prompts/`, and `.github/hooks/` | Provide customizations for supported {% data variables.product.prodname_copilot_short %} clients and features. | Repository; support varies by client | [AUTOTITLE](/copilot/reference/customization-cheat-sheet) |
| `.github/workflows/copilot-setup-steps.yml` or `.github/workflows/copilot-code-review.yml` | Customizes an {% data variables.product.prodname_actions %}-based environment for {% data variables.product.prodname_copilot_short %} agents or code review. | Repository | [AUTOTITLE](/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/customize-the-agent-environment) |
| {% endif %} |

You can use a `GOVERNANCE.md` file to document project roles and how decisions are made. {% data variables.product.github %} doesn't use this file as a default community health file for other repositories.

{% ifversion ghes %}
When you work with a local checkout of a {% data variables.product.prodname_ghe_server %} repository, your {% data variables.product.prodname_copilot_short %} client can use supported customization files from that checkout, such as `.github/copilot-instructions.md`. Support varies by client. See [AUTOTITLE](/enterprise-cloud@latest/copilot/reference/customization-cheat-sheet#ide-and-surface-support).

For information about using local clients with {% data variables.product.prodname_ghe_server %}, see [AUTOTITLE](/copilot/copilot-on-ghes/about-copilot-on-ghes).
{% endif %}

## The `.github` repository

A personal account or organization can have a repository named `.github`. Some files in this repository can provide defaults for other repositories owned by the same account. For example, if a repository has no contributing guidelines, {% data variables.product.github %} can use a default `CONTRIBUTING.md` from the account's eligible `.github` repository. Default files are not copied into the other repositories.

Only supported file types provide defaults. For example, a `dependabot.yml`, `CODEOWNERS`, or workflow file in the `.github` repository does not automatically configure the account's other repositories.

For default community health files, {% ifversion ghec %}an {% data variables.enterprise.prodname_emu_org %} must use an internal `.github` repository. For other eligible accounts, the repository must be public.{% else %}the `.github` repository must be public.{% endif %} The requirements can differ for other uses of the repository.

An organization can also use its `.github` repository for shared resources:

* A `profile/README.md` file in a public `.github` repository provides the public organization profile README. See [AUTOTITLE](/organizations/collaborating-with-groups-in-organizations/customizing-your-organizations-profile).
* A `workflow-templates/` directory at the root of the repository contains workflow templates for the organization. See [AUTOTITLE](/actions/how-tos/reuse-automations/create-workflow-templates).
{% ifversion copilot %}* An `agents/` directory at the root of the repository can contain organization-level {% data variables.copilot.custom_agents_short %}. Organization members can use these agents even if they don't have access to the repository. See [AUTOTITLE](/copilot/how-tos/administer-copilot/manage-for-organization/prepare-for-custom-agents).{% endif %}

## The `.github-private` repository

An organization can use a repository named `.github-private` for a member-only organization profile. The profile README is stored in `profile/README.md` at the root of that repository. The repository must have private visibility for this use. The name `.github-private` does not itself determine the repository's visibility.

{% ifversion copilot %}
An organization can also store its {% data variables.copilot.custom_agents_short %} in an `agents/` directory at the root of its `.github-private` repository, instead of its `.github` repository. An enterprise can designate an organization's `.github-private` repository as a source of enterprise-level agents and managed settings. For example, the `copilot/{% data variables.copilot.managed_setting_file %}` file can provide managed settings to supported clients. See [AUTOTITLE](/copilot/how-tos/administer-copilot/manage-for-enterprise/use-managed-settings/get-started).

For enterprise governance, the designated repository can have internal or private visibility. Use private visibility if the same repository also hosts a member-only organization profile README.

To set up a governance repository, see [AUTOTITLE](/copilot/how-tos/administer-copilot/manage-for-enterprise/manage-agents/create-github-private-repo).
{% endif %}

## Protecting configuration files

Changes to shared files can affect other repositories or users. You can use a `CODEOWNERS` file to assign owners to configuration files and to the `CODEOWNERS` file itself. You can then require code owner approval for changes using branch protection. See [AUTOTITLE](/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches#require-pull-request-reviews-before-merging).

## Forks and configuration

A fork is a separate repository that starts as a copy of an upstream repository. The copy includes files in the copied branches, such as files in a `.github` directory. The fork has its own settings, and some features aren't automatically enabled:

* {% data variables.product.prodname_actions %} workflows don't run in a fork by default. You must enable {% data variables.product.prodname_actions %} in the fork. See [AUTOTITLE](/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflows-in-forked-repositories).
* {% data variables.product.prodname_dependabot_version_updates %} aren't automatically enabled on a fork when a `dependabot.yml` file is present. See [AUTOTITLE](/code-security/how-tos/secure-your-supply-chain/secure-your-dependencies/configure-version-updates#enabling-version-updates-on-forks).
* If the upstream repository has {% data variables.product.prodname_dependabot_security_updates %} enabled, they are disabled in a newly created fork. See [AUTOTITLE](/code-security/reference/supply-chain-security/dependabot-security-updates#enablement-for-forked-repositories).

By default, a fork has the same name as its upstream repository, although you can choose a different name when creating it. If you're forking a `.github` repository only to propose changes upstream, choose a different name for your fork. If you keep the `.github` name, review the files in the branches you copy. See [AUTOTITLE](/pull-requests/how-tos/work-with-forks/fork-a-repo).

## Next steps

To share default community health files across your account's repositories, see [AUTOTITLE](/communities/setting-up-your-project-for-healthy-contributions/creating-a-default-community-health-file).
