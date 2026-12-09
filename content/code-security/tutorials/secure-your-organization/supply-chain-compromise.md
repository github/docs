---
title: Responding when a dependency or GitHub action you use is compromised
shortTitle: Respond to a supply chain attack
intro: Investigate a suspected compromise of a dependency or {% data variables.product.github %} action used by your project. Determine your exposure, contain the threat, and remediate the impact.
allowTitleToDifferFromFilename: true
versions:
  feature: supply-chain-compromise
contentType: tutorials
---

Your projects often depend on packages and prebuilt actions maintained by others. If an attacker compromises one of them or its publishing process, malicious code can reach any repository, workflow, or computer that uses the affected version. The code can access available tokens, secrets, and permissions, which attackers can use to spread the attack.

> [!IMPORTANT]
> {% data reusables.security.incident-response-guidelines %}

## Prerequisites

* **Required roles**: Different steps require different permissions. This guide identifies the roles that can take specific actions. You may need to coordinate with others, such as repository administrators, organization or enterprise owners, and security teams.
* **Resources**: Familiarize yourself with {% data variables.product.github %}'s investigation tools and their limitations. If you are an enterprise owner, ideally, you will have already configured audit log streaming {% ifversion ghec %} and enabled IP address disclosure {% endif %}before an incident, so that you can make use of this data in your investigation. See [AUTOTITLE](/code-security/tutorials/secure-your-organization/prepare-for-a-security-incident).

## Understanding common supply chain attack patterns

The following table describes common attack patterns. Depending on the attack, malicious code can steal credentials, establish persistent access, or spread to packages you maintain.

| Attack vector | Technique | Impact |
|---------------|-----------|--------|
| Maintainer account takeover | Attackers use social engineering, phishing that intercepts one-time authentication codes, or malicious software that steals credentials to take over a maintainer’s account. They then use the account to publish malicious versions of trusted packages. | If your dependency specifications allow a range of versions and you install without an existing lockfile, your package manager may select a malicious version within that range. Updating dependencies can also introduce the malicious version. |
| CI/CD pipeline exploitation | Attackers exploit insecure {% data variables.product.prodname_actions %} workflows, such as those that use `pull_request_target`, to run untrusted pull request code or handle untrusted inputs unsafely. They may steal secrets available to the workflow, including access tokens, passwords, and cloud credentials. They can use stolen package publishing tokens to publish malicious package versions. | Stolen secrets can give attackers access to other systems and data. Malicious releases may appear to come from a trusted publishing process because attackers use legitimate credentials or compromised build infrastructure. |
| {% data variables.product.prodname_actions %} tag poisoning | Attackers move an existing {% data variables.product.prodname_actions %} tag to point to a malicious commit, replacing the code that runs when a workflow references that tag.| Workflows that reference the affected tag, such as `@v4`, instead of pinning to a full commit SHA (`@<sha>`), may execute malicious code without any changes to their workflow files. |
| Dependency injection | Attackers add a malicious dependency to a package’s dependency manifest. The added dependency runs malicious code during installation through a script such as an npm `postinstall` hook. | Installing the package can execute malicious code even if the package’s own source code is unchanged. Reviews that focus only on source code changes and overlook dependency manifest or lockfile changes may miss the compromise. |
| Self-propagating worms | Malicious code in a compromised package automatically steals access tokens from the environment where it runs. It then uses those tokens to publish malicious versions of other packages that the tokens grant access to. | The attack can spread from a dependency you install to packages you maintain, exposing your users to malicious releases. Each newly compromised package can repeat the process, extending the attack to more projects and users. |
| Typosquatting | Attackers publish malicious packages with names that closely resemble legitimate packages. | You could install one by mistake, allowing it to run malicious code during installation. |
| Multi-stage payloads | Attackers use an installation script, such as an npm postinstall hook, to run a JavaScript loader that downloads a Python backdoor. The backdoor allows attackers to run commands remotely and maintain access to the affected system. | The attack can compromise the entire system. Using multiple stages and programming languages can help it evade security tools that monitor only one package ecosystem. |
| IDE extension compromise | Attackers publish malicious versions of extensions to marketplaces, such as Open VSX or {% data variables.product.prodname_vs %} Marketplace.| The extension may steal credentials, modify files, or run malicious code on their machines. |

## Step 1: Identify the compromised component (Triage)

Establish which upstream component is compromised and whether your projects could use it. If you identify an active compromise, begin containment immediately rather than waiting to finish the investigation. See [Step 3: Contain the compromise and restore trusted builds (Mitigate)](#step-3-contain-the-compromise-and-restore-trusted-builds-mitigate).

Many security advisories list the indicators of compromise from the campaign. Follow the guidelines below on how you can conduct your investigation to determine the level of compromise.

### Gather information about the compromised component

When a supply chain compromise is announced, establish:

* Which package ecosystems, packages, or actions are affected
* Which package versions, action tags, or commit SHAs are affected
* When the compromised versions or references were available
* Which indicators of compromise are known, such as filenames or attacker-controlled domains

### Check for existing {% data variables.product.github %} security alerts

Check whether {% data variables.product.github %} has already flagged the compromise in your repositories.

* **{% data variables.product.prodname_advisory_database %}**: Anyone can browse the [{% data variables.product.prodname_advisory_database %}](https://github.com/advisories?query=type%3Amalware) for malware advisories. Search for the affected package to check whether a malware advisory has been published and which versions it covers.{% ifversion dependabot-malware-alerts %}
* **{% data variables.product.prodname_dependabot_malware_alerts %}**: If {% data variables.product.prodname_dependabot_malware_alerts_short %} are enabled, {% data variables.product.prodname_dependabot %} creates an alert when a package in a repository's default branch matches a malware advisory. Filter alerts by the affected package name. {% data variables.product.prodname_dependabot_malware_alerts_short_caps %} cover supported package ecosystems only, not {% data variables.product.prodname_actions %}. See [AUTOTITLE](/code-security/how-tos/secure-your-supply-chain/secure-your-dependencies/configure-malware-alerts).{% endif %}
* **Security overview**: Use your organization or enterprise security overview to see if alerts have been raised across multiple repositories.

Alert details often list affected versions, patched versions, and remediation steps. Use them to identify repositories that contain the affected package.

## Step 2: Determine where the compromised code ran and what it could access (Scope)

Build an inventory of affected repositories, workflow runs, and development environments. Distinguish between finding a reference to a compromised component and finding evidence that its malicious code ran.

### Search repositories for indicators

Use {% data variables.product.github %} code search to look for package names, versions, action references, or filenames listed in the incident advisory. Code search covers only the current default branch, not historical revisions or other branches. An empty result does not rule out exposure. Review workflow runs during the exposure window, then inspect the workflow files and lockfiles at the revisions those runs used.

Search results are limited to repositories you can access. In the queries below, use `org:YOUR-ORG` to search an organization, `repo:OWNER/REPOSITORY` to search one repository, or `user:YOUR-USERNAME` to search repositories owned by a personal account.

#### Search dependency lockfiles

1. Search committed lockfiles for a known malicious package or version.

   For example, search for the package in `package-lock.json`. Replace `YOUR-ORG` with the organization name and `INDICATOR` with a package name or affected version string listed in the incident advisory.

   {% ifversion code-search-upgrade %}

   ```text
   org:YOUR-ORG path:package-lock.json "INDICATOR"
   ```

   {% else %}

   ```text
   org:YOUR-ORG filename:package-lock.json "INDICATOR"
   ```

   {% endif %}

1. Repeat the query with other lockfile names, such as `poetry.lock`, `Gemfile.lock`, `pnpm-lock.yaml`, `yarn.lock`, `go.sum`, or `Cargo.lock`.

#### Search workflow files and actions references

1. Search for workflows that reference a compromised action:

   ```text
   org:YOUR-ORG path:.github/workflows "OWNER/ACTION-NAME@"
   ```

1. Search for known malicious workflow files by filename, replacing `WORKFLOW-NAME` with the filename of a malicious workflow identified in the incident advisory:

   ```text
   {% ifversion code-search-upgrade %}
   org:YOUR-ORG path:.github/workflows/WORKFLOW-NAME
   {% else %}
   org:YOUR-ORG path:.github/workflows filename:WORKFLOW-NAME
   {% endif %}
   ```

1. For workflows referencing an affected tag, inspect the workflow run logs to determine which commit actually ran.

#### Search for other indicators

1. Search for unexplained branches, which attackers sometimes create to exfiltrate data.
1. Search for suspicious filenames identified in the incident advisory.

   For example, to find `cloud.json`, search:

   {% ifversion code-search-upgrade %}

   ```text
   org:YOUR-ORG path:cloud.json
   ```

   {% else %}

   ```text
   org:YOUR-ORG filename:cloud.json
   ```

   {% endif %}

### Investigate potential exposure

Check whether your workflows or CI/CD pipelines ran a compromised action or installed an affected package version. Identify the credentials and resources those workflows could access.

#### Investigate affected workflow runs

For each workflow using a compromised action, investigate further:

1. Check workflow run history during the compromised window.
   1. Navigate to the repository's **Actions** tab and filter runs by the affected workflow and date range.
   1. Use the REST API for bulk queries across repositories:

      ```http
      GET /repos/{OWNER}/{REPOSITORY}/actions/runs?created={START-DATE}..{END-DATE}
      ```

   1. Review all runs during the compromised window regardless of outcome. A failed run may have executed malicious code before failing, and a successful run may not have reached the compromised step depending on workflow structure.

1. Determine if any runs executed the malicious version.
   1. In each affected job's **Set up job** log, find the action download message, such as `Download action repository 'OWNER/ACTION-NAME@REF' (SHA:...)`, and record its resolved SHA. Then check whether the step using that action actually executed.
   1. Compare the resolved SHA against the known malicious commit SHAs published in the advisory.

1. Identify what secrets were accessible to those workflow runs.
   1. Review the workflow YAML for `secrets:` references, `env:` blocks pulling from {% raw %}`${{ secrets.MY_SECRET }}`{% endraw %}, and environment deployments.
   1. Check which environments the workflow targets. Environment secrets are only exposed if the run satisfies that environment's protection rules (branch restrictions, required reviewers, wait timers). See [AUTOTITLE](/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments).
   1. Check organization-level secrets, since they may also be available depending on the repository's access policy. On your organization's "Settings" page, under "Secrets and variables", click **Actions** to see which secrets are shared with the affected repository.

1. Check if the workflow had write permissions that could have been abused.
   1. Review the workflow YAML's `permissions:` block combined with your organization's default token permissions. If no `permissions:` block is present, the organization or repository's default applies. See [AUTOTITLE](/organizations/managing-organization-settings/disabling-or-limiting-github-actions-for-your-organization#setting-the-permissions-of-the-github_token-for-your-organization).
   1. Pay particular attention to permissions that could allow an attacker to push code (`contents: write`), publish packages (`packages: write`), or request OIDC tokens for cloud access (`id-token: write`).

#### Investigate dependency resolution in CI/CD pipelines

Beyond compromised actions, your CI pipelines may have pulled malicious package versions during builds:

1. Check if dependency install steps use unpinned version ranges, for example `^1.14.0`, that could have resolved to a compromised release during the exposure window.
1. Check if any workflow had access to publish tokens for package registries. A compromised build could propagate the attack to your own packages.

### Check network indicators

Many supply chain compromises involve outbound connections to attacker-controlled infrastructure. If the incident advisory publishes command-and-control domains or IP addresses:

1. Review your corporate network logs, DNS logs, and proxy logs for connections from developer machines or self-hosted runners to the published indicators.
1. Check endpoint detection and response (EDR) tooling for outbound connections during the exposure window.

   > [!NOTE] {% data variables.actions.github_hosted_runners %} are ephemeral and their network telemetry is not available to users. Focus your investigation on the self-hosted runners and developer workstations where packages were installed.

### Review {% data variables.product.github %} audit logs

Review activity during the exposure window in the {% data variables.product.github %} logs available to you:

* **Personal accounts:** Check your security log.
* **Organization owners:** Check your organization's audit log.{% ifversion ghec or ghes %}
* **Enterprise owners:** Check your enterprise audit log, which includes events from every organization in the enterprise.{% endif %}

To learn which {% data variables.product.github %} audit logs you can access, see [Audit logs](/code-security/reference/security-incident-response/investigation-tools#audit-logs).

1. Search for these events using the `action:` filter:

   | Indicator | Audit log event | What to check for |
   |-----------|-----------------|-------------------|
   | Unexpected workflow runs | `action:workflows.created_workflow_run` | Unfamiliar runs. This event is available through the REST API, audit log streaming, or JSON/CSV exports, not the web interface. |
   | New repositories created | `action:repo.create` | Unexpected repositories. |
   | Repository visibility changes | `action:repo` | Unexpected changes, such as a private repository becoming public. |
   | Fine-grained PAT approvals | `action:personal_access_token` | Unexpected `access_granted` events. {% data variables.product.pat_v1_plural %} are not logged at the organization level. |
   | New SSH or deploy keys | `action:public_key.create` | Unfamiliar user SSH keys or repository deploy keys. User SSH key events are visible in {% data variables.product.prodname_ghe_cloud %} with {% data variables.product.prodname_emus %}. |
   | {% data variables.product.prodname_oauth_app %} authorizations | `action:oauth_authorization.create` (personal security log only) | Ask affected users to check their personal security logs for app authorizations they don't recognize or didn't expect to grant. |
   | Organization membership changes | `action:org.add_member`, `action:org.invite_member` | Unexpected additions or invitations. |

1. Check for events initiated by accounts that may have been compromised, especially outside normal business hours or from unfamiliar IP addresses.

For the full list of event names, see [AUTOTITLE](/authentication/keeping-your-account-and-data-secure/security-log-events) (Personal accounts) and [AUTOTITLE](/organizations/keeping-your-organization-secure/managing-security-settings-for-your-organization/audit-log-events-for-your-organization) (Organization accounts).{% ifversion ghec or ghes %} For enterprise events, see [AUTOTITLE](/admin/monitoring-activity-in-your-enterprise/reviewing-audit-logs-for-your-enterprise/audit-log-events-for-your-enterprise).{% endif %}

### Assess blast radius

Use the affected environments and credentials you identified to determine what the attacker could have accessed:

* What repositories did compromised tokens have access to?
* What organizations could compromised accounts access?
* What cloud infrastructure could compromised credentials reach?
* Could compromised publishing credentials have been used to publish malicious versions of packages you maintain?
* Were any downstream users or partners exposed?

## Step 3: Contain the compromise and restore trusted builds (Mitigate)

Stop further execution of the compromised component, remove unauthorized access and persistence, and restore affected environments. Continue investigating as you take these actions.

### Contain further execution and spread

Take these actions as soon as you know that a component you use is affected. You don't need to confirm exposure first.

#### Block compromised actions

To stop the compromised action from running anywhere while you update references, block it with an {% data variables.product.prodname_actions %} policy. If your policy allows specified actions, add `!OWNER/ACTION-NAME@*` to the list and keep the other entries. If your policy allows all actions, switch to allowing or blocking specified actions and use `*, !OWNER/ACTION-NAME@*`. Workflows that use the blocked action will fail until they're updated.
   * **Repository administrators:** Block the action for a single repository, including repositories under a personal account. See [AUTOTITLE](/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository).
   * **Organization owners:** Block the action for their organization. See [AUTOTITLE](/organizations/managing-organization-settings/disabling-or-limiting-github-actions-for-your-organization#managing-github-actions-permissions-for-your-organization).{% ifversion ghec or ghes %}
   * **Enterprise owners:** Block the action for every organization in the enterprise at once. See [AUTOTITLE](/admin/enforcing-policies/enforcing-policies-for-your-enterprise/enforcing-policies-for-github-actions-in-your-enterprise#enforcing-policies).{% endif %}

#### Disable {% data variables.product.prodname_actions %} for the organization

If the evidence shows widespread contamination, consider disabling {% data variables.product.prodname_actions %} for all repositories in your organization. See [AUTOTITLE](/organizations/managing-organization-settings/disabling-or-limiting-github-actions-for-your-organization#managing-github-actions-permissions-for-your-organization).

#### Disable build scripts

If disabling {% data variables.product.prodname_actions %} is too disruptive, disable build scripts within workflows as a temporary measure to prevent further spread or exfiltration. With dependencies, most package managers support an `--ignore-scripts` flag or equivalent configuration. For example, see [`ignore scripts`](https://docs.npmjs.com/cli/v11/using-npm/config#ignore-scripts) in the npm documentation and [`bundle config`](https://guides.rubygems.org/command-reference/bundle-config/) in the RubyGems documentation.

If your workflow invokes build scripts within your repository, audit them to add those flags.

#### Replace compromised dependency versions

Update your dependency specification and lockfile to use an exact version verified as unaffected.

Use your ecosystem's override mechanism to prevent transitive resolution to the malicious version (for example, npm `overrides`, Yarn `resolutions`, or pip constraints).

#### Replace compromised action references

Replace tag-based references such as `uses: OWNER/ACTION-NAME@v4` with `uses: OWNER/ACTION-NAME@FULL-COMMIT-SHA`. Replace `OWNER/ACTION-NAME` with the action's owner and name, and `FULL-COMMIT-SHA` with a full commit SHA that you verified is unaffected. Pinning prevents a tag change from selecting different code, but does not establish that the code is safe.

#### Do a clean install instead of an incremental install

   1. Update and review the lockfile to remove compromised versions before reinstalling. For npm, run `npm ci` instead of `npm install`. It installs the versions recorded in `package-lock.json` and fails if `package.json` and the lockfile are out of sync.
   1. For Python, create a fresh virtual environment and install a fully pinned `requirements.txt` generated with `pip-compile` using `pip install -r requirements.txt --no-deps`. This avoids retaining packages already installed in the environment.

### Revoke and replace exposed credentials

Revoke or rotate every credential that was available in a compromised environment.

Malware on a compromised machine can capture new credentials as you create them, so you should only rotate credentials from a device you know is clean. Reimage compromised machines before you sign in from them again.

| Environment or service | What to revoke, rotate, or restrict |
|-------------|---------------|
| CI/CD ({% data variables.product.prodname_actions %}) | Repository secrets, organization secrets, environment secrets, OIDC trust policies (restrict subject claims if a compromised workflow could have requested tokens for your cloud accounts) |
| Developer machines | SSH keys, GPG keys, cloud credentials (AWS/Azure/GCP), API tokens, `.env` files |
| Package registries | Publish tokens |
| {% data variables.product.github %} | {% data variables.product.pat_generic_caps_plural %}, {% data variables.product.prodname_oauth_app %} tokens, {% data variables.product.prodname_github_app %} private keys |
| Cloud providers | IAM access keys, service account credentials, any cached STS tokens |

> [!NOTE] Revoking a credential's access to an organization doesn't necessarily revoke the credential itself.

For revocation options by credential type and role, see [AUTOTITLE](/organizations/managing-programmatic-access-to-your-organization/github-credential-types#credential-revocation).

### Check for persistence mechanisms

Supply chain malware can establish persistence after the initial infection. If you confirm exposure, check for the following:

#### On {% data variables.product.github %} repositories

1. Search for unauthorized workflow files added to `.github/workflows/` after the exposure date, since persistence may be delayed.
1. Check for new or unexpected branches created using compromised tokens.
1. Look for new repositories created under your organization. Exfiltration targets often have generic names.
1. Review recent commits for unauthorized changes to workflow files or dependency manifests.

#### On self-hosted runners

1. Treat any self-hosted runner that ran compromised code as fully compromised. Rebuild or reimage it.
1. Check for added {% data variables.product.prodname_actions %} runner registrations.
1. Review runner labels and configurations for any signs of tampering.

#### On developer machines and infrastructure

1. Review your local machines, CI infrastructure, and cloud environments for persistence mechanisms such as scheduled tasks, startup scripts, or unauthorized processes.
1. Consult your endpoint security tooling and your organization's incident response procedures for host-level investigation.

## Step 4: Inform users of affected downstream releases (Notify)

If you publish a package that other projects depend on, notify downstream users when you confirm that the compromise affected a version you distributed.

1. Identify the affected packages and versions, and determine when each version was available.
1. Stop new installs of the affected versions. Use the controls your package registry provides, such as deprecating or unpublishing a release.
1. Explain the confirmed impact and what users need to do. For example, tell them to update to an unaffected version, investigate environments where compromised code ran, or revoke potentially exposed credentials. Include unaffected versions or workarounds where available.
1. Update the notification as your investigation progresses. Distinguish confirmed findings from matters still under investigation.{% ifversion fpt or ghec %}
1. For affected open source projects on {% data variables.product.github %}, publish a repository security advisory to share this information with downstream users. See [AUTOTITLE](/code-security/how-tos/report-and-fix-vulnerabilities/fix-reported-vulnerabilities/publish-repository-advisory).{% endif %}

## Step 5: Address gaps in supply chain defenses (After actions)

Review how the compromised component entered your environment, what it could access, and whether it could spread through your publishing processes. Use {% data variables.product.prodname_github_issues %} to track and record gaps in dependency management, workflow permissions, publishing controls, and investigation records, then assign owners to the improvements you identify.

Consider implementing the following practices and controls to reduce future exposure:

| Practice | Who | Why it matters for supply chain attacks | Further information |
|----------|-----|----------------------------------------|---------------------|
| Pin actions to full commit SHAs | Workflow authors | Prevents a tag change from silently changing the code your workflow runs. | [AUTOTITLE](/actions/how-tos/secure-your-work) |
| Sign in with a passkey or security key | Everyone, especially accounts with package publishing access | Phishing-resistant sign-in protects accounts that publish packages or modify workflows. | [AUTOTITLE](/authentication/authenticating-with-a-passkey/about-passkeys) and [Configuring two-factor authentication using a security key](/authentication/securing-your-account-with-two-factor-authentication-2fa/configuring-two-factor-authentication#configuring-two-factor-authentication-using-a-security-key) |
| Require phishing-resistant authentication | Organization and enterprise owners | Enforce passkeys or FIDO2 with SAML SSO and an IdP policy, where supported. | [AUTOTITLE](/enterprise-cloud@latest/organizations/managing-saml-single-sign-on-for-your-organization/about-identity-and-access-management-with-saml-single-sign-on) ({% data variables.product.prodname_ghe_cloud %} only) |
| Use lockfiles and clean installs in CI | Developers and maintainers | `npm ci` uses the reviewed lockfile. Use a fully pinned Python requirements file in a fresh virtual environment. | None |
| Protect workflow files with push rulesets | Organization owners and repository administrators | Rulesets can prevent unauthorized changes to `.github/workflows/`. | [AUTOTITLE](/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets) |
| Set a cooldown period for {% data variables.product.prodname_dependabot_version_updates %} | Developers and maintainers | Delays automatic updates to newly published package versions. | [Cooldown](/code-security/reference/supply-chain-security/dependabot-options-reference#cooldown-) |
| Adopt trusted publishing (OIDC) for package registries | Package maintainers | Restricts publishing to specified repositories and workflows. | [AUTOTITLE](/actions/concepts/security/openid-connect) |
| Disable install scripts in CI | Developers and maintainers | Prevents install-time code execution, such as `postinstall` hooks. | None |
| Set `GITHUB_TOKEN` default to read-only | Repository administrators, organization owners, and enterprise owners | Limits what a compromised workflow can do. | [AUTOTITLE](/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository#setting-the-permissions-of-the-github_token-for-your-repository) |
| Require signed commits on protected branches | Repository administrators | Rejects unsigned commits to protected branches. | [AUTOTITLE](/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches#require-signed-commits) |
| Gate sensitive workflow jobs with environments | Repository administrators | Set deployment branches to **Protected branches only** to restrict which branches can deploy to an environment. Jobs that reference the environment must pass its configured protection rules before running or accessing its secrets. | [AUTOTITLE](/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) |

For comprehensive security hardening guidance, see [AUTOTITLE](/code-security/tutorials/secure-your-organization/protect-against-threats).

To quickly enable recommended security features on a public repository, maintainers can use the [`gh secure`](https://github.com/GitHubSecurityLab/gh-secure) extension for {% data variables.product.prodname_cli %} from {% data variables.product.prodname_security %}.

## Further reading

* [AUTOTITLE](/code-security/tutorials/secure-your-organization/respond-to-a-security-incident)
* [AUTOTITLE](/code-security/tutorials/implement-supply-chain-best-practices/end-to-end-supply-chain-overview)
* [AUTOTITLE](/actions/reference/security/secure-use)