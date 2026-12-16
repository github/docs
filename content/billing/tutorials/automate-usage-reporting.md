---
title: Automating usage reporting with the REST API
intro: Learn how to automate reporting on your use of paid features using the REST API.
shortTitle: Automate usage reporting
redirect_from:
  - /billing/using-the-new-billing-platform/automating-usage-reporting
  - /billing/managing-your-billing/automating-usage-reporting
versions:
  fpt: '*'
  ghec: '*'
permissions: 'Enterprise owners, organization owners, and billing managers'
contentType: tutorials
category:
  - Track spending and control costs
---

After you transition to metered billing, you may want to automatically track usage and costs for paid {% data variables.product.github %} features in your internal reporting systems. For example, you might want to monitor spend over time, reconcile invoices, or feed usage data into finance or BI tools.

In this tutorial, you’ll learn how to use the REST API to retrieve billing usage data, filter it by time period or cost center, and automate recurring reports at the user, organization, or enterprise level. You’ll also learn how to interpret key fields in the response so you can turn raw usage data into meaningful cost insights.

## Prerequisites

Before you begin this tutorial, make sure that:

* You have access to billing data at the level you want to report on:
  * User-level reports: account holder
  * Organization-level reports: organization owner or billing manager
  * Enterprise-level reports: enterprise administrator or billing manager

* You’re familiar with making authenticated requests to the REST API. For an introduction, see [AUTOTITLE](/rest/using-the-rest-api).
* You authenticate using a {% data variables.product.pat_v1 %}. The billing usage endpoints do not support {% data variables.product.pat_v2_plural %}.{% ifversion enterprise-billing-github-app %} For enterprise-level reporting, you can authenticate with a {% data variables.product.prodname_github_app %} instead. See [Authenticating with a {% data variables.product.prodname_github_app %}](#authenticating-with-a-github-app).{% endif %}

Depending on your reporting needs, you may also want access to an internal system (such as a spreadsheet, database, or BI tool) where you can store and analyze the usage data retrieved from the API.

{% ifversion enterprise-billing-github-app %}

## Authenticating with a {% data variables.product.prodname_github_app %}

For enterprise-level reporting, you can authenticate with a {% data variables.product.prodname_github_app %} instead of a {% data variables.product.pat_generic %}. Your automation then does not depend on a token that belongs to an individual enterprise owner or billing manager, so your reports keep running when someone changes role or leaves the enterprise.

An enterprise owner can grant an app the enterprise billing permission at one of two levels of access:

* **Read**: The app can retrieve usage reports, budgets, and cost centers. This is the access the reporting in this tutorial requires.
* **Read and write**: The app can create, update, and delete budgets and cost centers, and add or remove resources from cost centers.

To report on usage with an app:

1. Register a {% data variables.product.prodname_github_app %} that requests the enterprise billing permission. See [AUTOTITLE](/apps/creating-github-apps/registering-a-github-app/registering-a-github-app).
1. Ask an enterprise owner to install the app on your enterprise. See [AUTOTITLE](/apps/using-github-apps/installing-a-github-app-on-your-enterprise).
1. Generate an installation access token for the enterprise installation. See [AUTOTITLE](/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app).
1. Send the installation access token in the `Authorization` header of your requests, in place of a {% data variables.product.pat_generic %}.

An installation access token expires after one hour, so your automation must generate a new token each time it runs or whenever the current token expires.

For the endpoints an app can call with each permission, see [AUTOTITLE](/rest/authentication/permissions-required-for-github-apps).

{% endif %}

## Step 1: Decide what level to report on

Decide which account level you want to report on. This determines **which REST API endpoint you’ll call** and what your report will include.

Choose the reporting level that best matches your goal:

| Reporting level   | When to use it   |
| ----------------- | ---------------- |
| **User** | You want a report for a single account, for example to understand personal usage and costs. |
| **Organization** | You want to track usage and costs for a specific organization, for example for team-level monitoring or chargeback. |
| **Enterprise** | You want a centralized view across multiple organizations, for example for finance reporting or cost center reporting. |

Once you’ve chosen a reporting level, you’ll use the corresponding endpoint in the next step to retrieve usage data and build an automated report.

## Step 2: Retrieve usage data for paid products

After you’ve decided which level to report on, use the REST API to retrieve usage data for paid {% data variables.product.github %} products. For all endpoints, see [AUTOTITLE](/rest/billing/usage).

{% data variables.product.github %} provides two types of billing usage data:

* **Usage summaries** – aggregated usage and cost data for all paid products.
* **{% data variables.product.prodname_ai_credits_short %} usage** – detailed usage and billing data for {% data variables.product.prodname_ai_credits_short %}, including included pool consumption and additional usage spend.

In most reporting scenarios, you'll start with a **usage summary** to understand overall usage and spend, and then use {% data variables.product.prodname_ai_credits_short %} usage data when you need deeper insight into {% data variables.product.prodname_copilot_short %} consumption.

### Retrieve a usage summary

Use the usage summary endpoint that corresponds to the reporting level you chose in Step 1.

For example, to retrieve a usage summary for an enterprise, make a request to:

`/enterprises/{enterprise}/settings/billing/usage/summary`

You must authenticate your request to this endpoint.

**Example using curl**

```bash
curl -L \
  -H "Authorization: Bearer $GITHUB_TOKEN" \
  -H "X-GitHub-Api-Version: {{ defaultRestApiVersion }}" \
  https://api.github.com/enterprises/ENTERPRISE/settings/billing/usage/summary
```

Replace `ENTERPRISE` with the enterprise slug and set the `GITHUB_TOKEN` environment variable to a {% data variables.product.pat_generic %} with the required billing permissions.{% ifversion enterprise-billing-github-app %} Alternatively, set `GITHUB_TOKEN` to an installation access token from a {% data variables.product.prodname_github_app %} with the enterprise billing permission.{% endif %}

**Example using the {% data variables.product.prodname_cli %}**

```bash
gh api \
  -H "X-GitHub-Api-Version: {{ defaultRestApiVersion }}" \
  /enterprises/ENTERPRISE/settings/billing/usage/summary
```

This endpoint returns aggregated usage data for all paid products for the current year by default. Each entry includes information such as the product, unit type, quantity used, and billed amount.

You can use the same approach to retrieve usage summaries for an organization or user by calling the equivalent endpoint for that account level.

### Retrieve {% data variables.product.prodname_ai_credits_short %} usage

If you need to report specifically on {% data variables.product.prodname_copilot_short %} consumption, use the AI usage endpoint for the same account level. This endpoint provides additional details such as included pool usage, billed additional usage, and consumption by model.

Each usage item also includes the model's token counts in the `tokenInput`, `tokenOutput`, `tokenImageInput`, `tokenImageOutput`, `tokenCacheRead`, and `tokenCacheWrite` fields, so you can see the token detail behind {% data variables.product.prodname_ai_credits_short %} consumption.

Token counts are available for usage on or after December 1, 2026. Usage before that date might not include token counts, so for time periods that start earlier, the token fields can return `0` or partial totals. To see token detail for earlier usage, download the AI usage report. See [AUTOTITLE](/billing/how-tos/products/view-productlicense-use#downloading-usage-reports).

## Step 3: Filter usage data by time period or cost center

By default, usage summary endpoints return data for the **current year**. To generate more targeted reports or analyze trends over time, you can filter usage data using query parameters.

### Filter by time period

You can limit the usage data returned by specifying one or more of the following query parameters:

* `year`
* `month`
* `day`
* `hour`

For example, to retrieve usage data for a specific month, include the `year` and `month` parameters in your request:

 ```http
GET /enterprises/{enterprise}/settings/billing/usage/summary?year=2024&month=12
```

Filtering by time period is useful when you want to:

* Generate monthly or daily usage reports
* Compare usage before and after a change, such as enabling a new feature
* Reconcile usage with invoices for a specific billing period

### Filter by cost center (enterprise only)

If you’re retrieving enterprise-level usage data, you can also filter results by cost center using the `cost_center_id` query parameter.

Filtering by cost center allows you to:

* Attribute usage and costs to specific teams or business units
* Generate cost center–specific reports for finance or leadership stakeholders

Cost center filtering is available only for enterprise usage summary endpoints.

In the next step, you’ll learn how to automate these API calls to generate recurring usage reports.

## Step 4: Automate recurring usage reports

Once you’ve identified the usage data you want to collect and how to filter it, you can automate your reporting by running the same API requests on a recurring schedule.

Common automation patterns include:

* Running scheduled API requests (for example, daily or monthly) to collect usage data
* Storing the results in an internal system such as a database, spreadsheet, or BI tool
* Using the data to monitor trends, detect changes in usage, or support cost reviews

When automating reports, consistency matters. Use the same reporting level, filters, and time ranges each time so that usage trends are comparable over time.

For example, you might:

* Run a monthly enterprise-level usage summary to track overall spend
* Generate cost center–specific reports for internal chargeback or showback
* Monitor usage growth after enabling new paid features

In the next step, you’ll learn how to interpret the usage and cost fields returned by the API so you can turn raw data into meaningful insights.

## Step 5: Interpret usage and cost fields in the API response

The usage summary response includes both **usage** and **cost** information. Understanding how these fields relate to each other helps you interpret spend, included usage, and billed overages.

Each usage item includes:

* A **quantity**, which represents the amount of usage for a specific product and unit type
* A **netAmount**, which represents the billed cost for that usage
* A **discountAmount**, which represents usage covered by included quotas or discounts

In general:

* Use **quantity** to understand how much of a product was consumed
* Use **netAmount** to understand what was billed
* Use **discountAmount** to understand how much usage was included or discounted

For example, a high quantity with a low netAmount may indicate that most usage was covered by included quotas, while a rising netAmount over time may indicate increased paid usage.

Different products report usage using different unit types (such as minutes, gigabytes, or requests). To calculate product-specific metrics or reproduce values from the previous billing platform, you may need to filter usage items by product and unit type and aggregate the results. Detailed examples are available in the reference documentation linked in the next step.

## Step 6: Calculate product-specific usage metrics

In some cases, you may need to calculate product-specific usage metrics from the usage summary response. This is most relevant if you want to generate custom reports for a specific product or reproduce values used in legacy reporting.

To calculate these metrics, you typically filter usage items by `product` and `unitType`, then aggregate fields such as `quantity`, `netAmount`, and `discountAmount`.

For detailed examples and product-specific calculations, see [AUTOTITLE](/billing/get-started/introduction-to-billing).
