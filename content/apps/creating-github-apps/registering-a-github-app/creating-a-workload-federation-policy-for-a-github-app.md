---
title: Creating a workload federation policy for a GitHub App
shortTitle: Create a workload federation policy
intro: Let trusted sources authenticate as your {% data variables.product.prodname_github_app %} without storing a private key as a secret.
product: '{% data reusables.gated-features.github-app-workload-federation %}'
permissions: Organization owners and {% data variables.product.prodname_github_app %} managers
versions:
  feature: github-app-workload-federation
category:
  - Register and configure a GitHub App
contentType: other
---

> [!NOTE]
> {% data reusables.apps.workload-federation-preview %} {% data reusables.apps.workload-federation-requirements %}

## About workload federation policies

A workload federation policy tells your {% data variables.product.prodname_github_app %} which OpenID Connect (OIDC) tokens it can trust. When an OIDC token is trusted, a workload can use the token as a federated credential to authenticate as the app, instead of using a JSON web token (JWT) signed with the app's private key.

Policies establish trust based on **claims** in the OIDC token. Each condition in a policy sets the value that a claim must have. When a workload uses an OIDC token to authenticate as the app, {% data variables.product.github %} compares the token's claims with the app's policies. A token must match at least one policy, and a token matches only if it meets every condition in that policy.

For {% data variables.product.prodname_actions %}, workload federation policies control which workflow runs can authenticate as the app. The OIDC token issued by {% data variables.product.prodname_actions %} includes details about the run, such as the repository, the workflow file, the branch, and the event that triggered it. 

## Planning your policies

A workflow developer may have asked you to configure a policy for their workflow, or you may be choosing multiple trusted workflows that need to be able to authenticate as the app. Before you create a policy, decide which workflow runs should be able to authenticate as the app. 

Any workflow run that matches at least one policy can authenticate as the app and request an installation access token with some or all of the permissions available to the app installation. This is in addition to any permissions granted to the workflow's `GITHUB_TOKEN`. A workflow can request an installation access token with limited permissions, but a policy can't require it to do so.

### Policy restrictions

To plan your policies in advance, consider the restrictions of policies:

* An app can have up to 10 policies. Each policy trusts just one workflow file in one repository, running on one branch. To trust more workflows or branches, you'll need to create a policy for each one.
* The **workflow file** is matched against the `workflow_ref` claim. This is always the top-level workflow that started the run, so you can't enter a reusable workflow to cover all workflows that call it. Each caller workflow must have its own policy.
* When an app has workload federation policies in place, you won't be able to make it public or transfer its ownership. You'll need to delete the app's policies first. You also can't add a policy to an app with a pending ownership transfer.

### Security best practices

A trusted workflow can use any of the app's permissions. Restrict who can change the workflow, what can trigger it, and what code it runs.

* **Trust as few workflows as possible.** Anyone who can edit a trusted workflow, or code that it runs, can act as the app. Only create policies for workflows that need the app.
* **Protect the branches you trust.** Use rulesets to require pull request reviews and block force pushes on trusted branches, so changes to trusted workflows are reviewed. See [AUTOTITLE](/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets).
* **Restrict trigger events.** Only allow the events your workflow actually uses, such as `push` or `workflow_dispatch`. A branch alone doesn't exclude events such as `pull_request_target`, `issue_comment`, or `workflow_run`. Users without write access can trigger these events, and the resulting runs can still match a trusted branch. See [AUTOTITLE](/actions/reference/security/securely-using-pull_request_target).
* **Limit the app's permissions.** Every trusted workflow shares the app's permissions. Grant only what those workflows need, and create separate apps for workflows that need different permissions or repositories. See [AUTOTITLE](/apps/creating-github-apps/registering-a-github-app/choosing-permissions-for-a-github-app).
* **Secure your trusted workflows.** If a vulnerability lets someone run unintended code in a trusted workflow, that code can act as the app. Common examples are script injection and checking out and running untrusted pull request code. See [AUTOTITLE](/actions/reference/security/secure-use).
* **Lock your workflow dependencies.** Use a lockfile to pin actions to specific commits so workflows run the code you trust, even if an action's tag or branch moves. See [AUTOTITLE](/actions/how-tos/secure-your-work/lock-workflow-dependencies).
* **Require a deployment environment for sensitive apps.** Add the `environment` claim to the policy so only jobs that reference a specific deployment environment can authenticate as the app. Then configure deployment protection rules on that environment, such as required reviewers. Someone must approve each job before it can act as the app. See [AUTOTITLE](/actions/reference/workflows-and-actions/deployments-and-environments#deployment-protection-rules).
* **Start with a pilot.** Confirm the policy and protections work for one low-risk workflow before adding more.

## Creating a policy

{% data reusables.organizations.navigate-to-org %}
{% data reusables.organizations.org_settings %}
1. In the left sidebar, click **{% octicon "code" aria-hidden="true" aria-label="code" %} Developer settings**, then click **Registered {% data variables.product.prodname_github_apps %}**.
1. Next to the {% data variables.product.prodname_github_app %} you want to configure, click **Edit**.
1. In the left sidebar, click **{% octicon "key" aria-hidden="true" aria-label="key" %} Credentials**.
1. Click the **Workload federation** tab.
1. Click **New policy**.

### Choosing a name and issuer

First, we'll choose a name for the policy and edit the default issuer value if needed. Currently, the only available issuer type is {% data variables.product.prodname_actions %}.

By default, the issuer (`iss`) value in OIDC tokens from {% data variables.product.prodname_actions %} is {% ifversion ghes %}`https://HOSTNAME/_services/token`{% else %}`https://token.actions.githubusercontent.com` or, on {% data variables.enterprise.data_residency_site %}, `https://token.actions.SUBDOMAIN.ghe.com`{% endif %}.

Keep this value as the default unless your enterprise has customized its `iss` value. If it has, the issuer should look like `https://token.actions.githubusercontent.com/ENTERPRISE-SLUG`. See [AUTOTITLE](/enterprise-cloud@latest/actions/reference/security/oidc#customizing-the-issuer-value-for-an-enterprise).

When you're ready, click **Continue**.

### Configuring the policy

A policy must match a single workflow in a single repository, running on a single branch. 

1. Select the repository first, then enter the filepath of the workflow file and select the branch that workflow runs must come from. The workflow run will need to exactly match all of these parameters. 

   * The repository and branch are matched against the `repository` and `ref` token claims, respectively.
   * The **workflow file** is matched against the `workflow_ref` claim.
   * To enforce a specific reusable workflow within the caller workflow, you can add `job_workflow_ref` as an optional claim below. This is the workflow file that defines the job requesting the token.

1. Under trigger events (`event_name` claim), choose **All events** or **Selected events**. We recommend **Selected events** and choosing only the events your workflow uses, such as `push`. A workflow run must match one of the selected events.
1. For more granular policies, add additional claims or custom claims.

   * Claims are keys that are present in the OIDC token by default, such as `environment` or `actor`. We recommend using individual claims rather than the `sub` claim, which combines several claims into one value.
   * Custom claims are specially configured keys, such as custom property values if your enterprise has added those to the OIDC token.
   
   For a full list of claims and example values, see [AUTOTITLE](/actions/reference/security/oidc).

The form also shows the audience (`aud`), which you can't edit. Workflows must request their OIDC token with this audience.

When you're ready, click **Create policy**.

## Next steps

Share the app's client ID with workflow developers, and ask them to update their workflows to use OIDC. You can find the client ID on the app's settings page.

For instructions for developers, see [AUTOTITLE](/actions/how-tos/secure-your-work/security-harden-deployments/workload-federation-in-github-apps).
