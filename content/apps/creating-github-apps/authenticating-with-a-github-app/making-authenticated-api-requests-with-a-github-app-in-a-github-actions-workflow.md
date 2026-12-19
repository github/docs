---
title: Making authenticated API requests with a GitHub App in a GitHub Actions workflow
shortTitle: Authenticate in Actions workflow
intro: 'You can use an installation access token from a {% data variables.product.prodname_github_app %} to make authenticated API requests in a {% data variables.product.prodname_actions %} workflow. You can also pass the token to a custom action to enable the action to make authenticated API requests.'
versions:
  fpt: '*'
  ghes: '*'
  ghec: '*'
redirect_from:
  - /apps/creating-github-apps/guides/making-authenticated-api-requests-with-a-github-app-in-a-github-actions-workflow
  - /apps/creating-github-apps/writing-code-for-a-github-app/making-authenticated-api-requests-with-a-github-app-in-a-github-actions-workflow
category:
  - Authenticate with a GitHub App
---

## About {% data variables.product.prodname_actions %} authentication

If you need to make authenticated API requests in a {% data variables.product.prodname_actions %} workflow or need to execute a custom action that requires a token, you should use the built-in `GITHUB_TOKEN` if possible. However, the `GITHUB_TOKEN` can only access resources within the workflow's repository. If you need to access additional resources, such as resources in an organization or in another repository, you can use a {% data variables.product.prodname_github_app %}.

Your workflow authenticates as the app to create an installation access token. The workflow can then use this token to make authenticated API requests, or pass it to a custom action that requires a token.

{% ifversion github-app-workload-federation %}
To authenticate as an app, you need a JSON web token (JWT). There are two ways to get this in a {% data variables.product.prodname_actions %} workflow:

* You can use **workload federation**, so that the app can use an OIDC token from a trusted workflow run as the JWT. {% data reusables.apps.workload-federation-app-ownership %} We recommend this method wherever you can use it. See [Using workload federation](#using-workload-federation).
* You can **generate the JWT yourself** and sign it with the app's private key. This method works for any app, but you must store the private key securely and rotate it. See.[Authenticating with a private key](#authenticating-with-a-private-key).

{% data reusables.apps.workload-federation-eligibility %}

## Using workload federation

> [!NOTE]
> {% data reusables.apps.workload-federation-preview %}

Workload federation allows {% data variables.product.prodname_github_apps %} to authenticate with OIDC tokens from trusted sources, so you don't need to generate a JSON web token signed with the app's private key. {% data reusables.apps.workload-federation-app-ownership %}

Supported versions of the `actions/create-github-app-token` action uses OIDC automatically when you don't provide a private key.

1. Ask an organization owner or app manager to create a workload federation policy for the app that matches your workflow. See [AUTOTITLE](/apps/creating-github-apps/registering-a-github-app/creating-a-workload-federation-policy-for-a-github-app).
1. Install the {% data variables.product.prodname_github_app %} on the repositories or organization that you want your workflow to access.
1. Store the client ID of your {% data variables.product.prodname_github_app %} as a configuration variable, such as `APP_CLIENT_ID`. You can find the client ID on the settings page for your app. See [AUTOTITLE](/apps/maintaining-github-apps/modifying-a-github-app-registration#navigating-to-your-github-app-settings).
{% data reusables.apps.workload-federation-action-steps %}

```yaml copy
on:
  workflow_dispatch:
jobs:
  demo_app_authentication:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      id-token: write
    steps:
      - name: Generate a token
        id: generate-token
        uses: actions/create-github-app-token@v3
        with:
          client-id: {% raw %}${{ vars.APP_CLIENT_ID }}{% endraw %}

      - name: Use the token
        env:
          GH_TOKEN: {% raw %}${{ steps.generate-token.outputs.token }}{% endraw %}
        run: |
          gh api octocat
```

For more information, including examples for obtaining the OIDC token directly and using it with other supported endpoints, see [AUTOTITLE](/actions/how-tos/secure-your-work/security-harden-deployments/workload-federation-in-github-apps).

## Authenticating with a private key
{% else %}
## Authenticating with a {% data variables.product.prodname_github_app %}
{% endif %}

1. Register a {% data variables.product.prodname_github_app %}. Give your {% data variables.product.prodname_github_app %} registration the necessary permissions to access the desired resources. For more information, see [AUTOTITLE](/apps/creating-github-apps/registering-a-github-app/registering-a-github-app) and [AUTOTITLE](/apps/creating-github-apps/registering-a-github-app/choosing-permissions-for-a-github-app).
1. Store the client ID of your {% data variables.product.prodname_github_app %} as a {% data variables.product.prodname_actions %} configuration variable. You can find the client ID on the settings page for your app. The client ID is different from the app ID. For more information about navigating to the settings page for your {% data variables.product.prodname_github_app %}, see [AUTOTITLE](/apps/maintaining-github-apps/modifying-a-github-app-registration#navigating-to-your-github-app-settings). For more information about storing configuration variables, see [AUTOTITLE](/actions/how-tos/write-workflows/choose-what-workflows-do/use-variables#defining-configuration-variables-for-multiple-workflows).
1. Generate a private key for your app. Store the contents of the resulting file as a secret. (Store the entire contents of the file, including `-----BEGIN RSA PRIVATE KEY-----` and `-----END RSA PRIVATE KEY-----`.) For more information, see [AUTOTITLE](/apps/creating-github-apps/authenticating-with-a-github-app/managing-private-keys-for-github-apps). For more information about storing secrets, see [AUTOTITLE](/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets).
1. Install the {% data variables.product.prodname_github_app %} on the right account and grant it permissions and access to any repositories that you want your workflow to access. For more information, see [AUTOTITLE](/apps/using-github-apps/installing-your-own-github-app).
1. In your {% data variables.product.prodname_actions %} workflow, create an installation access token, which you can use to make API requests.

   To do this, you can use a {% data variables.product.company_short %}-owned action as demonstrated in the following example. If you prefer to not use this action, you can fork and modify the [`actions/create-github-app-token` action](https://github.com/actions/create-github-app-token), or you can write a script to make your workflow create an installation token manually. For more information, see [AUTOTITLE](/apps/creating-github-apps/authenticating-with-a-github-app/authenticating-as-a-github-app-installation).

   The following example workflow uses the `actions/create-github-app-token` action to generate an installation access token. Then, the workflow uses the token to make an API request via the {% data variables.product.prodname_cli %}.

   In the following workflow, replace `APP_CLIENT_ID` with the name of the configuration variable where you stored your client ID. Replace `APP_PRIVATE_KEY` with the name of the secret where you stored your app private key.

```yaml copy
on:
  workflow_dispatch:
jobs:
  demo_app_authentication:
    runs-on: ubuntu-latest
    steps:
      - name: Generate a token
        id: generate-token
        uses: actions/create-github-app-token@v3
        with:
          client-id: {% raw %}${{ vars.APP_CLIENT_ID }}{% endraw %}
          private-key: {% raw %}${{ secrets.APP_PRIVATE_KEY }}{% endraw %}

      - name: Use the token
        env:
          GH_TOKEN: {% raw %}${{ steps.generate-token.outputs.token }}{% endraw %}
        run: |
          gh api octocat
```
