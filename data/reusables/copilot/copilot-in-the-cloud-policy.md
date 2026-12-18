{% data variables.copilot.copilot_in_the_cloud_short %} is a connected experience that lets users start and resume cloud sessions across the {% data variables.product.github %} website, {% data variables.product.prodname_mobile %}, {% data variables.copilot.copilot_cli_short %}, and the {% data variables.copilot.github_copilot_app_short %}. See [AUTOTITLE](/copilot/concepts/copilot-surfaces/copilot-on-github).

The **{% data variables.copilot.copilot_in_the_cloud_short %}** policy determines:

* Whether users can access the chat interface or assign work to {% data variables.product.prodname_copilot_short %} on the {% data variables.product.github %} website
* Whether users can start sessions in cloud sandboxes from local clients ({% data variables.copilot.copilot_cli_short %} and the {% data variables.copilot.github_copilot_app_short %})
* Whether the **{% data variables.product.prodname_copilot_short %} in {% data variables.product.prodname_mobile %}** child policy can allow access in {% data variables.product.prodname_mobile %}

The feature is enabled by default for eligible members, subject to enterprise and organization policies. By default, a chat session is scoped to one organization or the user's personal repositories. If an organization requires single sign-on (SSO), users must authenticate with SSO to access session data associated with its repositories.

For a comparison of the previous policies and the controls available now, see [AUTOTITLE](/copilot/get-started/whats-changing-with-copilot-in-the-cloud).
