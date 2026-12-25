---
title: Managing private keys for GitHub Apps
shortTitle: Manage private keys
intro: 'You can manage private keys to authenticate with your {% data variables.product.prodname_github_app %}.'
versions:
  fpt: '*'
  ghes: '*'
  ghec: '*'
category:
  - Authenticate with a GitHub App
---

## About private keys for {% data variables.product.prodname_github_apps %}

{% ifversion github-app-workload-federation %}
To make requests to the {% data variables.product.github %} API as the application itself, your app needs a JSON Web Token (JWT). In most cases, you sign the JWT with one of the app's private keys. For example, you can use a private key to sign a JWT in order to request an installation access token. For more information, see [AUTOTITLE](/apps/creating-github-apps/authenticating-with-a-github-app/obtaining-a-json-web-token-jwt-for-a-github-app).

A source that the app trusts may not need a private key at all. Instead, it can authenticate as the app with an OIDC token, which avoids storing the key as a secret. {% data reusables.apps.workload-federation-requirements %} See [AUTOTITLE](/actions/how-tos/secure-your-work/security-harden-deployments/workload-federation-in-github-apps).
{% else %}
After you create a {% data variables.product.prodname_github_app %}, you'll need to generate a private key in order to make requests to the {% data variables.product.github %} API as the application itself. For example, you need a private key to sign a JSON Web Token (JWT) in order to request an installation access token. For more information, see [AUTOTITLE](/apps/creating-github-apps/authenticating-with-a-github-app/obtaining-a-json-web-token-jwt-for-a-github-app)
{% endif %}

You can create up to 25 private keys for an app. You should use multiple keys in order to rotate keys without downtime in the event of a key compromise. If your application has 25 or more keys, you must delete some before you can create more.

Private keys do not expire and instead need to be manually revoked. For more information about how to revoke or delete a private key, see [Deleting private keys](#deleting-private-keys).

You must keep private keys for {% data variables.product.prodname_github_apps %} secure. For more information, see [Storing private keys](#storing-private-keys).

To verify that a private key matches a public key, see [Verifying private keys](#verifying-private-keys).

## Generating private keys

To generate a private key:

{% data reusables.apps.settings-step %}
{% data reusables.apps.enterprise-apps-steps %}
1. Next to the {% data variables.product.prodname_github_app %} that you want to generate a private key for, click **Edit**.
{% ifversion github-app-repository-permission-improvements %}1. In the left sidebar, click **{% octicon "key" aria-hidden="true" aria-label="code" %} Credentials**, then click **{% octicon "key" aria-hidden="true" aria-label="code" %} Key pairs**.
1. Click **New key**.{% else %}
1. Under "Private keys", click **Generate a private key**.{% endif %}
1. You will see a private key in PEM format downloaded to your computer. Make sure to store this file because GitHub only stores the public portion of the key. For more information about securely storing your key, see [Storing private keys](#storing-private-keys).

> [!NOTE]
> If you're using a library that requires a specific file format, the PEM file you download will be in `PKCS#1 RSAPrivateKey` format.

## Verifying private keys

{% data variables.product.github %} generates a fingerprint for each private and public key pair using the SHA-256 hash function. You can verify that your private key matches the public key stored on {% data variables.product.github %} by generating the fingerprint of your private key and comparing it to the fingerprint shown on {% data variables.product.github %}.

To verify a private key:

1. Find the fingerprint for the private and public key pair you want to verify in the {% ifversion github-app-repository-permission-improvements %}"Credentials"{% else %}"Private keys"{% endif %} section of the settings for your {% data variables.product.prodname_github_app %}. For more information, see [Generating private keys](#generating-private-keys).

{% ifversion github-app-repository-permission-improvements %}   ![Screenshot of a private key in a {% data variables.product.prodname_github_app %} settings page.](/assets/images/github-apps/github-apps-private-key-fingerprint-new.png){% else %}
   ![Screenshot of a private key in a {% data variables.product.prodname_github_app %} settings page. The fingerprint, the part of the private key after the colon, is outlined in dark orange.](/assets/images/github-apps/github-apps-private-key-fingerprint.png){% endif %}
1. Generate the fingerprint of your private key (PEM) locally by using the following command:

    ```shell
    openssl rsa -in PATH_TO_PEM_FILE -pubout -outform DER | openssl sha256 -binary | openssl base64
    ```

1. Compare the results of the locally generated fingerprint to the fingerprint you see in {% data variables.product.github %}.

## Deleting private keys

You can remove a lost or compromised private key by deleting it, but you must regenerate a new key before you can delete the existing key.

{% data reusables.apps.settings-step %}
{% data reusables.user-settings.developer_settings %}
{% data reusables.user-settings.github_apps %}
1. Next to the {% data variables.product.prodname_github_app %} that you want to delete a private key for, click **Edit**.
{% ifversion github-app-repository-permission-improvements %}1. In the left sidebar, click **{% octicon "key" aria-hidden="true" aria-label="code" %} Credentials**, then click **{% octicon "key" aria-hidden="true" aria-label="code" %} Key pairs**.
1. Under "Key pairs", to the right of the private key you want to delete, click **Delete**.{% else %}
1. Under "Private keys", to the right of the private key you want to delete, click **Delete**.{% endif %}
1. When prompted, confirm you want to delete the private key by clicking **Delete**. If your {% data variables.product.prodname_github_app %} has only one key, you will need to generate a new key before deleting the old key. For more information, see [Generating private keys](#generating-private-keys).

## Storing private keys

The private key is the single most valuable secret for a {% data variables.product.prodname_github_app %}. Consider storing the key in a key vault, such as [Azure Key Vault](https://azure.microsoft.com/en-gb/products/key-vault), and making it sign-only. This helps ensure that you can't lose the private key. Once the private key is uploaded to the key vault, it can never be read from there. It can only be used to sign things, and access to the private key is determined by your infrastructure rules.

Alternatively, you can store the key as an environment variable. This is not as strong as storing the key in a key vault. If an attacker gains access to the environment, they can read the private key and gain persistent authentication as the {% data variables.product.prodname_github_app %}.

You should not hard-code your private key in your app, even if your code is stored in a private repository.

For more information, see [AUTOTITLE](/apps/creating-github-apps/about-creating-github-apps/best-practices-for-creating-a-github-app).
