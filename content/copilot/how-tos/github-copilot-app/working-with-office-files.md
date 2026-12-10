---
title: Creating and editing Office files in the GitHub Copilot app
shortTitle: Work with Office files
allowTitleToDifferFromFilename: true
intro: 'Create and edit Word documents, Excel workbooks, and PowerPoint presentations with an agent in the {% data variables.copilot.github_copilot_app %}.'
product: '{% data reusables.gated-features.github-app %}<br>{% data reusables.copilot.github-app-download-button %}'
versions:
  feature: copilot
contentType: how-tos
category:
  - Author and optimize with Copilot
  - Bring Copilot into the rest of developers' work
---

> [!NOTE]
> {% data reusables.copilot.office-files-preview %}

You can open Word documents, Excel workbooks, and PowerPoint presentations in the {% data variables.copilot.github_copilot_app %} and edit them yourself in the right-hand panel. With a Microsoft 365 Copilot license, you can also ask {% data variables.product.prodname_copilot_short %} to create and edit Office files for you.

## About Office files in the {% data variables.copilot.github_copilot_app %}

The {% data variables.copilot.github_copilot_app %} includes built-in Office canvases for Word documents, Excel workbooks, and PowerPoint presentations. Unlike other canvases, Office canvases connect to your Microsoft 365 account. You sign in to your Microsoft 365 account in **Accounts** > **Sign in with Microsoft**.

What you can do depends on your Microsoft 365 licenses:

* **Microsoft 365 license:** Ask {% data variables.product.prodname_copilot_short %} in chat to open an existing file from OneDrive or SharePoint in the Office canvas, then edit the file yourself in the canvas.
* **Microsoft 365 Copilot license:** You can also use agentic features, where {% data variables.product.prodname_copilot_short %} creates and edits files for you when you ask in a session. Microsoft 365 Copilot agents do this work. Without this license, {% data variables.product.prodname_copilot_short %} can't create or change files in the Office canvas for you.

When you ask {% data variables.product.prodname_copilot_short %} to create or edit an Office file, the app hands the task to a Microsoft 365 Copilot agent. The handoff includes earlier conversation and tool context, not just your Office request. Microsoft 365 permissions, settings, and terms apply to that work. Opening an existing file and editing it yourself in the canvas doesn't hand off your conversation. See [Data shared with Microsoft 365](#data-shared-with-microsoft-365).

## Prerequisites

* The {% data variables.copilot.github_copilot_app %}, installed and signed in. See [AUTOTITLE](/copilot/get-started/quickstart-copilot-app).
* A Microsoft 365 account with access to the files you want to edit.
  * To use agentic features, where {% data variables.product.prodname_copilot_short %} creates files or edits them for you, a paid [Microsoft 365 Copilot license](https://learn.microsoft.com/copilot/manage/wordexcelppt-agents) is required.
* The **Built-in Office plugins for the {% data variables.copilot.github_copilot_app %}** policy in {% data variables.product.prodname_copilot_short %} settings, enabled for your account. During the public preview, this policy is enabled by default for {% data variables.copilot.copilot_individuals_short %} plans and disabled by default for {% data variables.copilot.copilot_business_short %} and {% data variables.copilot.copilot_enterprise_short %}. See [Managing access](#managing-access) later in this article.

## Opening an Office file in the canvas

You open Office files in the app canvas by asking {% data variables.product.prodname_copilot_short %} in a chat or agent session. With a Microsoft 365 Copilot license, you can also ask {% data variables.product.prodname_copilot_short %} to create a file, which opens in the canvas automatically. See [Creating a file](#creating-a-file).

Office canvases only open files stored in OneDrive or SharePoint, not local files. To open and edit a local Office file, the app offers to upload a separate copy to OneDrive. Your original local file remains unchanged, and edits affect the cloud copy. If you don't upload a copy, the file doesn't open in the Office canvas. Uploads are currently limited to 12 MiB.

Other people with access to the file in OneDrive or Sharepoint can edit the file at the same time. You can see their changes in real time.

1. In the {% data variables.copilot.github_copilot_app %}, open an existing conversation or start a chat or agent session.
1. Ask {% data variables.product.prodname_copilot_short %} to open the file. Give the link to a file in OneDrive or SharePoint, or the path to a local file. For example:

   ```copilot copy
   Open the Q3 planning workbook from my OneDrive.
   ```

1. If prompted, sign in to your Microsoft 365 account and respond to any requests for permission. For a local file, choose to upload a copy to OneDrive.

   The file opens in the Office canvas in the right-hand panel, where you can review and edit it.

1. To edit the file yourself, make changes directly in the right-hand panel and wait for them to save.

To undo changes, use Office's **Undo** control when available, or OneDrive or SharePoint version history to recover an earlier version.

## Creating and editing Office files with Microsoft 365 Copilot agents

Creating and editing Office files with agents in the {% data variables.copilot.github_copilot_app %} requires a Microsoft 365 Copilot license. When you ask {% data variables.product.prodname_copilot_short %} in an app session, a Microsoft 365 Copilot agent does the work under your Microsoft 365 identity. Check your Microsoft 365 plan and administrator guidance for applicable usage limits and charges. You can switch between editing the file yourself and asking {% data variables.product.prodname_copilot_short %} to make changes.

### Creating a file

1. In the {% data variables.copilot.github_copilot_app %}, start a chat or agent session.
1. Ask {% data variables.product.prodname_copilot_short %} to create a Word document, Excel workbook, or PowerPoint presentation. You can include details such as the structure, content, and formatting you need. For example:

   ```copilot copy
   Create an Excel workbook to track a project budget. Include columns for
   category, budget, actual spending, and the remaining amount. Add formulas
   to calculate the remaining amount.
   ```

1. If prompted, sign in to your Microsoft 365 account and respond to any requests for permission.

   The Microsoft 365 Copilot agent creates the file in OneDrive. The file opens in the Office canvas in the right-hand panel, where you can review and edit it.

### Editing a file

1. Open the conversation where you created the file, or open an existing file. See [Opening an Office file in the canvas](#opening-an-office-file-in-the-canvas).
1. Ask {% data variables.product.prodname_copilot_short %} to make changes. For example:

   ```copilot copy
   Add a totals row to this workbook. Keep the existing formulas
   and formatting.
   ```

1. Review the changes in the right-hand panel, including any calculations and content generated by {% data variables.product.prodname_copilot_short %}.
1. Continue editing the file yourself in the canvas, or ask {% data variables.product.prodname_copilot_short %} to make more changes.

To reverse a change, ask {% data variables.product.prodname_copilot_short %} in chat. You can also use Office's **Undo** control when available, or OneDrive or SharePoint version history to restore an earlier version. If an operation is interrupted or its result is unclear, check the file in Microsoft 365 before asking {% data variables.product.prodname_copilot_short %} to repeat it, to avoid duplicate files or changes.

## Managing access

The **Built-in Office plugins for the {% data variables.copilot.github_copilot_app %}** policy controls access to Office files in the {% data variables.copilot.github_copilot_app %}. During the public preview, this policy is enabled by default for {% data variables.copilot.copilot_individuals_short %} plans and disabled by default for {% data variables.copilot.copilot_business_short %} and {% data variables.copilot.copilot_enterprise_short %}. The policy is separate from the policy for the {% data variables.copilot.github_copilot_app %}. You can manage it in your personal {% data variables.product.prodname_copilot_short %} settings, and administrators can manage it in organization or enterprise {% data variables.product.prodname_copilot_short %} settings.

For instructions on managing policies, see:

* [AUTOTITLE](/copilot/how-tos/manage-your-account/manage-policies)
* [AUTOTITLE](/copilot/how-tos/administer-copilot/manage-for-organization/manage-policies)
* [AUTOTITLE](/copilot/how-tos/administer-copilot/manage-for-enterprise/manage-enterprise-policies)

Microsoft 365 permissions apply to files accessed through the integration. Connecting a Microsoft 365 account doesn't change those permissions, but {% data variables.product.prodname_copilot_short %} can work with any file that account can access. Use a Microsoft 365 account that your organization allows for this work, and check the connected Microsoft account in **Accounts** before working with sensitive files. The app doesn't check whether your Microsoft 365 tenant matches your {% data variables.product.github %} organization.

Session tool permissions govern agent actions. Depending on your tool permission settings, Office actions can proceed without another approval prompt. Specify the file and changes you want, and review the result.

## Data shared with Microsoft 365

When you ask {% data variables.product.prodname_copilot_short %} to create or edit an Office file, the {% data variables.copilot.github_copilot_app %} hands the task to a Microsoft 365 Copilot agent for Word, Excel, or PowerPoint. This is separate from processing by the model selected for your {% data variables.product.prodname_copilot_short %} conversation. Opening a file and editing it yourself in the canvas doesn't send this handoff.

The handoff includes your request and up to **20 user turns** of conversation context, including user messages, final assistant replies, and earlier tool arguments and results. The serialized conversation is limited to **512 KiB**. Individual message text and tool results are limited to **256 KiB** each, and tool arguments are limited to **64 KiB** each. The context can contain private code, file contents, command output, or information from other connected services. For create and edit requests, the app also sends the {% data variables.product.github %} session ID as `conversationId`.

When you provide a local Office file for editing, the app also uploads a separate copy to OneDrive. See [Opening an Office file in the canvas](#opening-an-office-file-in-the-canvas).

Start a new conversation for an Office task when earlier conversation content should not be shared with Microsoft 365. Only include information that your organization permits you to send to the connected Microsoft 365 account.

Microsoft processes the transferred context and agent responses under the Microsoft 365 terms and data-handling commitments applicable to your account and enabled services. {% data variables.product.github %}'s terms don't govern that processing. Microsoft 365 administrator settings govern the models available to Microsoft 365 Copilot agents.

For details about training restrictions, optional feedback, processing locations, and model providers, see Microsoft's documentation:

* [Data, Privacy, and Security for Microsoft Copilot](https://learn.microsoft.com/copilot/plan/microsoft-365-copilot-privacy)
* [Understanding AI functionality and models in Microsoft Online Services](https://learn.microsoft.com/copilot/plan/ai-models-overview)

### Retention and deletion

Microsoft 365 retains Copilot interaction records separately from saved Office files. Administrators can manage those records with Microsoft Purview retention policies and eDiscovery. Retention policies and legal holds can preserve records after you delete activity history.

Disconnecting an account, deleting a conversation, and deleting an Office file have different effects:

| Action | Effect |
| --- | --- |
| Disconnect the Microsoft 365 account | Stops new integration actions and clears the plugin's selected account and authentication tokens. Does not delete Microsoft-side records or files, remove the account from Windows or other Office applications, or delete other locally stored plugin data. |
| Delete the conversation in the {% data variables.copilot.github_copilot_app %} | Removes the app's session record, Library references, and canvas snapshot. Does not delete Microsoft-side records, saved Office files, or other locally stored plugin data. |
| Archive the conversation | Does not delete its retained content or Microsoft-side records and files. |
| Delete the Office file in OneDrive or SharePoint | Uses that service's document deletion process. Does not delete Copilot interaction records. |
| Delete Microsoft Copilot activity history | Requests deletion of the Microsoft-side interaction history, subject to applicable retention policies and holds. |

For Microsoft-side interaction records, use the activity-history controls or contact your Microsoft 365 administrator for retention and eDiscovery requests. See [Delete your Microsoft Copilot activity history](https://support.microsoft.com/office/76de8afa-5eaf-43b0-bda8-0076d6e0390f) and [Learn about retention for Copilot and AI apps](https://learn.microsoft.com/purview/retention-policies-copilot) in the Microsoft documentation.

For more guidance on using agents responsibly, see [AUTOTITLE](/copilot/responsible-use/agents).
