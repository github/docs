---
title: Configuring workload federation for GitHub Apps
shortTitle: Workload federation in GitHub Apps
intro: Authenticate as a {% data variables.product.prodname_github_app %} in your workflows without storing the app's private key as a secret.
product: '{% data reusables.gated-features.github-app-workload-federation %}'
versions:
  feature: github-app-workload-federation
contentType: how-tos
category:
  - Secure your workflows
---

> [!NOTE]
> {% data reusables.apps.workload-federation-preview %}

## Overview

Workflows often use a {% data variables.product.prodname_github_app %} to access resources that the `GITHUB_TOKEN` can't reach, such as other repositories in your organization. Traditionally, this requires generating a JSON web token (JWT) signed with the app's private key, and storing the private key as a secret that must be protected and rotated.

As a more secure alternative, you can use the workload federation feature for {% data variables.product.prodname_github_apps %}. Your workflow uses an OIDC token as a **federated credential** for the app. The flow looks like this:

1. An organization owner or app manager creates workload federation policies to define which OIDC tokens an app should trust. Each policy trusts a single workflow file running on a single branch.
1. Developers update trusted workflows to use the new authentication method.
1. When a trusted workflow runs, it uses the OIDC token to authenticate as the {% data variables.product.prodname_github_app %} on supported endpoints that require a JWT. Typically, the workflow requests an installation access token that it can then use to automate processes in the organization.

{% data reusables.apps.workload-federation-requirements %}

## Supported endpoints

An app can authenticate as itself on any endpoint that accepts a JWT. However, the workload federation {% data variables.release-phases.public_preview %} includes the following REST API endpoints only. Other endpoints that apps can authenticate to still need a JWT signed with the app's private key.

* [Create an installation access token for an app](/rest/apps/apps#create-an-installation-access-token-for-an-app)
* [Get the authenticated app](/rest/apps/apps#get-the-authenticated-app)
* [Get an organization installation for the authenticated app](/rest/apps/apps#get-an-organization-installation-for-the-authenticated-app)
* [Get a repository installation for the authenticated app](/rest/apps/apps#get-a-repository-installation-for-the-authenticated-app)
* [Get a user installation for the authenticated app](/rest/apps/apps#get-a-user-installation-for-the-authenticated-app)

When using these endpoints with an OIDC token, you **must** provide the client ID of the app as a query parameter.

Most workflows only need to create an installation access token, which they use to make API requests as the app _installation_. After you have an installation access token, you can use it with any endpoint that the installation's permissions and repository access allow.

## Creating a workload federation policy

For a workflow to authenticate as an app using OIDC, an organization owner or app manager must create a workload federation policy that defines your workflow runs as a trusted source. See [AUTOTITLE](/apps/creating-github-apps/registering-a-github-app/creating-a-workload-federation-policy-for-a-github-app).

If you're asking someone else to create the policy, they will need to know the repository, workflow file path, specific branch, and allowed {% data variables.product.prodname_actions %} event types that should be able to create an installation access token for the app.

## Updating your workflows

Before you update a workflow, make sure that:

* The app is installed on the repositories or organization you want the workflow to access.
* The app's client ID is stored as a configuration variable, for example `APP_CLIENT_ID`. OIDC requests identify the app by its client ID. See [AUTOTITLE](/actions/how-tos/write-workflows/choose-what-workflows-do/use-variables).
* Someone has created a workload federation policy for the app that matches your workflow.

Then, how you update your workflow depends on what you need:

* **To get an installation access token**, which is what most workflows need, use the `actions/create-github-app-token` action. The action exchanges the OIDC token for an installation access token for you. See [Using the `create-github-app-token` action](#using-the-create-github-app-token-action).
* **To call another supported endpoint with the OIDC token**, such as checking the app's installation, make the requests yourself. See [Using the REST API directly](#using-the-rest-api-directly).

{% data reusables.actions.oidc-permissions-token %}

### Using the `create-github-app-token` action

The `actions/create-github-app-token` action uses OIDC automatically when you don't provide a private key. To update an existing workflow:

{% data reusables.apps.workload-federation-action-steps %}

Before:

```yaml
jobs:
  my-job:
    runs-on: ubuntu-latest
    steps:
      - id: app-token
        uses: actions/create-github-app-token@v3.4.0
        with:
          client-id: {% raw %}${{ vars.APP_CLIENT_ID }}{% endraw %}
          private-key: {% raw %}${{ secrets.APP_PRIVATE_KEY }}{% endraw %}
```

After:

{% data reusables.apps.workload-federation-action-example %}


By default, the installation access token has all the permissions of the app installation. The workflow's `permissions` key doesn't restrict the installation access token, because it only applies to `GITHUB_TOKEN`. To request a token with fewer permissions, add a `permission-*` input to the `actions/create-github-app-token` step for each permission the job needs, such as `permission-contents: read`. For more information, see the [`actions/create-github-app-token`](https://github.com/actions/create-github-app-token#permission-permission-name) README.

### Using the REST API directly

To call a supported endpoint yourself, request an OIDC token with the audience `$GITHUB_SERVER_URL/login/oauth`, then pass it as a bearer token. For more information about requesting the token, see [AUTOTITLE](/actions/reference/security/oidc#methods-for-requesting-the-oidc-token). Every request must include the app's client ID in the `client_id` query parameter.

For example, before a job makes changes across your organization's repositories, you might check that the app is installed on the organization and has the permissions the job needs. The following example gets an OIDC token, then gets the app's installation on the organization that owns the repository. It prints which repositories and permissions the installation has, and fails the job if the app can't write to repository contents.

As when using the action, make sure the job or workflow has the `id-token: write` permission. If the workflow didn't already set `permissions`, any permission you don't list is set to `none`, so also grant any other permissions the job needs, such as `contents: read`.

```yaml copy
jobs:
  check-app-installation:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      id-token: write
    env:
      CLIENT_ID: {% raw %}${{ vars.APP_CLIENT_ID }}{% endraw %}
    steps:
      - name: Check the app's organization installation
        run: |
          OIDC_TOKEN=$(curl -sS -G \
            -H "Authorization: bearer $ACTIONS_ID_TOKEN_REQUEST_TOKEN" \
            --data-urlencode "audience=$GITHUB_SERVER_URL/login/oauth" \
            "$ACTIONS_ID_TOKEN_REQUEST_URL" | jq -r .value)

          INSTALLATION=$(curl -sS --fail-with-body \
            -H "Authorization: Bearer $OIDC_TOKEN" \
            "$GITHUB_API_URL/orgs/$GITHUB_REPOSITORY_OWNER/installation?client_id=$CLIENT_ID")

          echo "$INSTALLATION" | jq '{id, repository_selection, permissions}'

          if [ "$(echo "$INSTALLATION" | jq -r '.permissions.contents')" != "write" ]; then
            echo "::error::The app needs write access to repository contents."
            exit 1
          fi
```

If you can't use the `create-github-app-token` action, you can also request an installation access token with raw requests. Get the installation ID from one of the installation endpoints, then call the endpoint to create an installation access token, passing the OIDC token and client ID in the same way.

## Removing private key secrets

After every workflow that uses the private key secret has moved to OIDC, delete the secret so it can't be misused. If no other workflows or services use the key, you can also delete it from the app. You can't delete an app's last private key, but {% data variables.product.github %} only stores the public portion of each key, so if no one keeps a copy of the private key, it can't be used to authenticate as the app. See [AUTOTITLE](/apps/creating-github-apps/authenticating-with-a-github-app/managing-private-keys-for-github-apps).

## Troubleshooting

* **`401 Federated credential authentication failed`**: The workflow's OIDC token probably doesn't match any of the app's workload federation policies. Inspect the claims in your workflow's token and compare them with the policy. See [AUTOTITLE](/actions/reference/security/oidc#debugging-your-oidc-claims).
* **The workflow can't get an OIDC token**: Check that the job has the `id-token: write` permission.
* **The action asks for a private key**: Check that you use the `client-id` input, not `app-id`, and that you reference the action as at least `v3` or pin it to v3.5.0 or later.
