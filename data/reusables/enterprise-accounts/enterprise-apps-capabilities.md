Enterprise-installed {% data variables.product.prodname_github_apps %} cannot call every enterprise API, but several APIs have already been updated to support {% data variables.product.prodname_github_apps %}. These APIs and GraphQL mutations include:

* [List and create organizations in your enterprise](/graphql/reference/enterprise-admin#mutation-createenterpriseorganization)
* [Manage users in your enterprise](/graphql/reference/enterprise-admin#object-enterprise)
* Create and manage {% data variables.product.prodname_github_app %} installations in your organizations
* Manage enterprise custom repository properties
{%- ifversion enterprise-billing-github-app %}
* Manage enterprise billing, including budgets, cost centers, and usage reports. For more information, see [AUTOTITLE](/rest/billing).
{%- endif %}
{%- ifversion enterprise-copilot-settings-github-app %}
* Manage {% data variables.product.prodname_copilot_short %} seat assignments for your enterprise
{%- endif %}
{%- ifversion ghec %}
* Authorize {% data variables.product.pat_v1_plural %} and verified, user-owned SSH authentication keys for SSO in selected organizations. See [AUTOTITLE](/authentication/authenticating-with-single-sign-on/authorizing-credentials-for-single-sign-on-with-a-github-app).
{%- endif %}
* Call the enterprise SCIM APIs

Check the [changelog](https://blog.github.com/changelog/) for updates on new APIs and permissions for {% data variables.product.prodname_github_apps %}.
