1. In your workflow, reference the `actions/create-github-app-token` action as at least `v3`, or pin it to v3.5.0 or later. Earlier versions don't support OIDC.
1. Add the `id-token: write` permission. If the workflow didn't already set `permissions`, any permission you don't list is set to `none`, so also grant any other permissions the job needs, such as `contents: read`.
1. Use the `client-id` input for the action to identify the app, without the `private-key` input. The `app-id` input doesn't support OIDC.
