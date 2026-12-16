---
title: Downloading your license for GitHub Enterprise
intro: 'You can download a copy of your license file for {% data variables.product.prodname_ghe_server %}.'
permissions: 'Enterprise owners can download license files from the website. Enterprise owners, billing managers, and users with an enterprise custom role that grants billing-read or billing-write permission can download metered license files using the API.'
versions:
  ghec: '*'
  ghes: '*'
shortTitle: Download your license
redirect_from:
  - /free-pro-team@latest/billing/managing-your-license-for-github-enterprise
  - /enterprise/admin/installation/managing-your-github-enterprise-license
  - /enterprise/admin/categories/licenses
  - /enterprise/admin/articles/license-files
  - /enterprise/admin/installation/about-license-files
  - /enterprise/admin/articles/downloading-your-license
  - /enterprise/admin/installation/downloading-your-license
  - /enterprise/admin/articles/upgrading-your-license
  - /enterprise/admin/installation/updating-your-license
  - /enterprise/admin/installation/managing-your-github-enterprise-server-license
  - /enterprise/admin/overview/managing-your-github-enterprise-license
  - /billing/managing-your-license-for-github-enterprise
  - /billing/managing-your-license-for-github-enterprise/downloading-your-license-for-github-enterprise
contentType: how-tos
category:
  - Manage enterprise licenses
---


{% data reusables.billing.usage-based-billing %}

## About license files for {% data variables.product.prodname_enterprise %}

After you purchase or upgrade a license for {% data variables.product.prodname_enterprise %} from {% data variables.contact.contact_enterprise_sales %}, you must download your new license file. For more information about licenses for {% data variables.product.prodname_enterprise %}, see [AUTOTITLE](/billing/concepts/enterprise-billing/ghes-license-files).

{% data reusables.enterprise-licensing.contact-sales-for-renewals-or-seats %}

## Downloading your license file

There are three possible ways to download a license file for {% data variables.product.prodname_ghe_server %}.

1. If you are using a trial of {% data variables.product.prodname_ghe_server %}, if you do not have an enterprise account on {% data variables.product.prodname_ghe_cloud %}, if you have {% data variables.enterprise.data_residency_site %} with volume license billing, or if you are not sure, you may be able to download your license file from the {% data variables.product.prodname_enterprise %} website.

1. If you are an existing {% data variables.product.prodname_enterprise %} customer with an enterprise account on {% data variables.product.prodname_ghe_cloud %}, or if you have {% data variables.enterprise.data_residency_site %} with metered license billing, you can download your license file from {% data variables.product.prodname_dotcom_the_website %} or {% data variables.enterprise.data_residency_site %}.

1. If your enterprise uses metered license billing, you can use the REST API on {% data variables.product.prodname_dotcom_the_website %} or {% data variables.enterprise.data_residency_site %} to download your newest existing license file.

If you have any questions about downloading your license, contact {% data variables.contact.contact_enterprise_sales %}. For more information about enterprise accounts, see [AUTOTITLE](/enterprise-cloud@latest/admin/concepts/enterprise-fundamentals/enterprise-accounts){% ifversion ghes %} in the {% data variables.product.prodname_ghe_cloud %} documentation.{% elsif ghec %}.{% endif %}

## Downloading your license file from the {% data variables.product.prodname_enterprise %} website

Go to the [{% data variables.product.prodname_enterprise %} website](https://enterprise.github.com/download) to download your license file.

## Downloading your license file from {% data variables.product.prodname_dotcom_the_website %} or {% data variables.enterprise.data_residency_site %}

You must be an enterprise owner to download a license file from {% data variables.product.prodname_dotcom_the_website %} or {% data variables.enterprise.data_residency_site %}.

{% data reusables.enterprise-accounts.access-enterprise-on-dotcom %}
{% data reusables.enterprise-accounts.licensing-tab-both-platforms %}
1. Optionally, if a yellow banner appears, click **Generate new license** to generate a new license key. A yellow banner appears in either of the following situations:
   * Your license usage for {% data variables.product.prodname_ghe_cloud %} has changed. For metered billing enterprises, this means the consumed Cloud license count has increased, and you can generate a new license with updated seat capacity.
   * Your current server license key expires within 30 days.

   > [!NOTE]
   > If your enterprise uses metered (usage-based) billing, the seat count in your generated Server license is based on the number of **consumed Cloud licenses** at the time of generation. The license is valid for one year. For more information about how Cloud and Server license usage work together, see [AUTOTITLE](/billing/concepts/enterprise-billing/combined-enterprise-use).

1. Scroll down to "Enterprise Server licenses". Next to the license you want to download, click **{% octicon "download" aria-hidden="true" aria-label="download" %} Download**.

## Downloading your license file using the REST API

Use `GET /enterprises/{enterprise}/server-licenses/download` to download your enterprise's newest existing license file from {% data variables.product.prodname_dotcom_the_website %} or {% data variables.enterprise.data_residency_site %}. The endpoint is not available on a {% data variables.product.prodname_ghe_server %} appliance and does not generate or renew licenses.

### Prerequisites

These instructions use a {% data variables.product.pat_v1 %}. Before you start, check these requirements:

* **Enterprise eligibility:** Your enterprise must be eligible for metered {% data variables.product.prodname_ghe_server %} licensing and must not be a trial or suspended enterprise. Volume licenses are not supported by this endpoint.
* **Your access:** You must be an enterprise owner, billing manager, or have an enterprise custom role with billing-read (`read_enterprise_billing`) or billing-write permission. Being an organization administrator alone is not sufficient. These API permissions do not change the owner-only website permissions.
* **Token scopes:** Your token must have the `manage_billing:enterprise` or `admin:enterprise` scope. The `read:enterprise` scope alone is not sufficient. {% data variables.product.pat_v2_caps_plural %} and {% data variables.product.prodname_oauth_app %} tokens are not supported. See [AUTOTITLE](/enterprise-cloud@latest/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens){% ifversion ghes %} in the {% data variables.product.prodname_ghe_cloud %} documentation{% endif %}.
* **Token platform:** Your token must be created on the platform you are downloading from. A token from {% data variables.product.prodname_dotcom_the_website %} does not authorize a request to {% data variables.enterprise.data_residency_site %}.

Geographic restrictions apply to your enterprise's billing country and the billing and trade controls country information recorded for your account. If a restriction applies to either your enterprise or your account, the API returns `451`.

### Which license is downloaded

Each request selects the newest-created license record for your enterprise. You cannot supply a license reference, select a historical record, or fall back to an older file.

Expired or canceled records are still selectable, so the newest record does not necessarily have an available file or a license that is unexpired or suitable for your appliance.

### Downloading the file

The endpoint supports API versions `2022-11-28` and `2026-03-10`. The `X-GitHub-Api-Version` header is optional. If you omit it, the default version, currently `2022-11-28`, applies.

1. Run the command for your platform. Replace `ENTERPRISE` with your enterprise slug and `YOUR-TOKEN` with your {% data variables.product.pat_v1 %}. For {% data variables.enterprise.data_residency_site %}, also replace `SUBDOMAIN` with your enterprise's dedicated subdomain. Each command makes one request and saves the binary response to `license.ghl`. The `--fail` option prevents an HTTP error's JSON response from being saved as a license file.

   For {% data variables.product.prodname_dotcom_the_website %}:

   ```shell
   curl --fail --show-error \
     --output license.ghl \
     --header "Accept: application/octet-stream" \
     --header "Authorization: Bearer YOUR-TOKEN" \
     --header "X-GitHub-Api-Version: 2026-03-10" \
     "https://api.github.com/enterprises/ENTERPRISE/server-licenses/download"
   ```

   For {% data variables.enterprise.data_residency_site %}:

   ```shell
   curl --fail --show-error \
     --output license.ghl \
     --header "Accept: application/octet-stream" \
     --header "Authorization: Bearer YOUR-TOKEN" \
     --header "X-GitHub-Api-Version: 2026-03-10" \
     "https://api.SUBDOMAIN.ghe.com/enterprises/ENTERPRISE/server-licenses/download"
   ```

1. Check that curl exits successfully before using `license.ghl`. If the request fails, do not use the output file.

### Troubleshooting download errors

The API returns errors as JSON, not as license files. A `404` response can indicate an unavailable or ineligible enterprise, or a missing license record or file. It does not indicate license-generation progress or failure.

For supported authentication methods, status codes, and response details, see [AUTOTITLE](/enterprise-cloud@latest/rest/enterprise-admin/licensing){% ifversion ghes %} in the {% data variables.product.prodname_ghe_cloud %} documentation{% endif %}.

## Uploading your license file

After you download your license file, you can upload the file to {% data variables.product.prodname_ghe_server %} to validate your application. Uploading uses your separate appliance host, appliance credentials, and network access to the appliance, not the cloud API host or token used for downloading. For more information, see {% ifversion ghec %}[AUTOTITLE](/enterprise-server@latest/billing/how-tos/manage-server-licenses/upload-new-license) in the {% data variables.product.prodname_ghe_server %} documentation.{% elsif ghes %}[AUTOTITLE](/enterprise-server@latest/billing/how-tos/manage-server-licenses/upload-new-license).{% endif %}
