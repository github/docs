---
title: Inspecting and testing Copilot's work in a cloud sandbox
shortTitle: Inspect and test cloud work
intro: 'Access the cloud sandbox where {% data variables.product.prodname_copilot_short %} works, so you can debug and test its changes like you would locally.'
versions:
  feature: copilot
contentType: how-tos
category:
  - Author and optimize with Copilot
---

When {% data variables.product.prodname_copilot_short %} works in a cloud sandbox, you can access the sandbox too, so you can debug and test its changes like you would on your own machine. Browse, download, and upload files, run commands in a terminal, and open the apps it builds in your browser, without checking out the branch or deploying anything.

File access, the terminal, and port forwarding are only available for sessions that run in a cloud sandbox, not for sessions that run on {% data variables.product.prodname_actions %}. For more information, see [AUTOTITLE](/copilot/concepts/security-governance-and-network-settings/about-cloud-sandboxes).

## Browsing, uploading, and downloading files

Use the file browser to check the current state of the sandbox, give {% data variables.product.prodname_copilot_short %} files to work with, or download files that it creates. The file browser is available on {% data variables.product.prodname_dotcom_the_website %}, in the {% data variables.copilot.github_copilot_app %}, and in {% data variables.product.prodname_vscode %}.

To use the file browser on {% data variables.product.prodname_dotcom_the_website %}:

1. In the session, click {% octicon "sidebar-expand" aria-label="Open workbench" %} to open the workbench.
1. Click {% octicon "plus" aria-label="New workbench tab" %}, then click **Files**.
1. Choose what to do:

   * **Preview a file**: Click the file. You can preview text files up to 1 MB.
   * **Download a file**: Click the file, then click {% octicon "download" aria-label="Download file" %}.
   * **Upload files**: Drag the files onto a folder, or click **Upload files**.

## Opening a terminal

Open a terminal to debug like you would locally. For example, run the test suite, check the output, then tell {% data variables.product.prodname_copilot_short %} what to fix.

* **{% data variables.product.prodname_dotcom_the_website %}**: In the session, click {% octicon "sidebar-expand" aria-label="Open workbench" %} to open the workbench. Then click {% octicon "plus" aria-label="New workbench tab" %} and choose **Open terminal**.
* **{% data variables.copilot.github_copilot_app %}**: In a cloud session, click **Toggle panel**, then click **Terminal**.
* **{% data variables.product.prodname_mobile %}**: Open the session, tap {% octicon "kebab-horizontal" aria-label="More options" %}, then tap **Terminal**.

You can also open a terminal for a cloud session in {% data variables.product.prodname_vscode %}.

## Testing a web app running in a sandbox with port forwarding

You can set up port forwarding so you can test a web app or API running in {% data variables.product.prodname_copilot_short %}'s cloud sandbox from your local machine, like you would a local development server, without deploying to a staging environment.

Forwarded ports are private. Only you can open the URL, after you sign in with your {% data variables.product.github %} account. To forward a port, you need write access to the repository.

### Asking {% data variables.product.prodname_copilot_short %} to forward a port

You can ask {% data variables.product.prodname_copilot_short %} to forward a port in any client that supports cloud sessions.

1. Ask {% data variables.product.prodname_copilot_short %} to start the app and forward its port. For example:

   ```text copy
   Start the development server and forward its port so I can try the app.
   ```

1. Open the URL that {% data variables.product.prodname_copilot_short %} returns.

If the page doesn't load, check that the app is running. A port can be forwarded before anything is listening on it, but its URL only works once the app starts.

### Forwarding a port yourself

To forward a port on {% data variables.product.prodname_dotcom_the_website %}:

1. Open the session, then click {% octicon "plug" aria-label="Forwarded ports" %} in the header.
1. Under "App port", type the port that your app listens on, then click **Forward port**.
1. Click **Open preview**.

To stop forwarding a port, click {% octicon "x" aria-label="Stop forwarding port" %} next to it. The app keeps running in the sandbox.

The {% data variables.copilot.github_copilot_app %} also has controls to forward ports and view your forwarded ports.
