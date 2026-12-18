{% ifversion enterprise-teams-github-apps %}
These endpoints are only available to authenticated members of the enterprise team's enterprise or to {% data variables.product.prodname_github_apps %} installed on the enterprise. Classic {% data variables.product.pat_generic_plural %} and {% data variables.product.prodname_oauth_apps %} require the `read:enterprise` [scope](/apps/oauth-apps/building-oauth-apps/scopes-for-oauth-apps) for `GET` requests and `admin:enterprise` for other requests.
{% else %}
These endpoints are only available to authenticated members of the enterprise team's enterprise with classic {% data variables.product.pat_generic_plural %} with the `read:enterprise` [scope](/apps/oauth-apps/building-oauth-apps/scopes-for-oauth-apps) for `GET` APIs and `admin:enterprise` for other APIs.

These endpoints are not compatible with {% data variables.product.pat_v2_plural %} or {% data variables.product.prodname_github_app %} access tokens.
{% endif %}

{% data variables.product.prodname_dotcom %} generates the enterprise team's `slug` from the team `name` and adds the `ent:` prefix.
