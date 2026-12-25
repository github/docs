---
title: Managing your payment and billing information
intro: 'Learn how to view, modify, and remove your payment information and billing contacts using the new billing platform.'
versions:
  feature: enhanced-billing-platform
redirect_from:
  - /billing/setting-up-paid-accounts-for-procurement-companies/setting-up-enterprise-accounts-for-procurement-companies/renewing-your-clients-enterprise-account
  - /billing/how-tos/manage-for-client/renew-client-enterprise
  - /billing/using-the-enhanced-billing-platform-for-enterprises/managing-your-payment-and-billing-information
  - /billing/using-the-billing-platform/adding-or-editing-a-payment-method
  - /billing/using-the-billing-platform/viewing-your-payment-history-and-receipts
  - /billing/using-the-billing-platform/adding-information-to-your-receipts
  - /billing/using-the-billing-platform/setting-your-billing-email
  - /billing/using-the-new-billing-platform/managing-your-payment-and-billing-information
  - /billing/managing-your-github-billing-settings/adding-or-editing-a-payment-method
  - /billing/managing-your-github-billing-settings/adding-information-to-your-receipts
  - /billing/managing-your-github-billing-settings/setting-your-billing-email
  - /billing/managing-your-github-billing-settings/viewing-your-payment-history-and-receipts
  - /billing/managing-your-billing/managing-your-payment-and-billing-information
  - /github/setting-up-and-managing-billing-and-payments-on-github/viewing-your-payment-history-and-receipts
  - /github/setting-up-and-managing-billing-and-payments-on-github/managing-your-github-billing-settings/viewing-your-payment-history-and-receipts
  - /articles/downloading-receipts
  - /articles/downloading-receipts-for-personal-accounts
  - /articles/downloading-receipts-for-organizations
  - /articles/viewing-your-payment-history-and-receipts
  - /github/setting-up-and-managing-billing-and-payments-on-github/adding-information-to-your-receipts
  - /github/setting-up-and-managing-billing-and-payments-on-github/managing-your-github-billing-settings/adding-information-to-your-receipts
  - /articles/can-i-add-my-credit-card-number-to-my-receipts
  - /articles/can-i-add-extra-information-to-my-receipts--2
  - /articles/how-can-i-add-extra-information-to-my-receipts
  - /articles/could-you-add-my-card-number-to-my-receipts
  - /articles/how-can-i-add-extra-information-to-my-personal-account-s-receipts
  - /articles/adding-information-to-your-personal-account-s-receipts
  - /articles/how-can-i-add-extra-information-to-my-organization-s-receipts
  - /articles/adding-information-to-your-organization-s-receipts
  - /articles/adding-information-to-your-receipts
permissions: '{% data reusables.permissions.enhanced-billing-platform %}'
shortTitle: Manage payment info
contentType: how-tos
category:
  - Set up payment
---

The payment methods available depend on your account type. Enterprise and organization accounts have more payment options than personal accounts. Invoiced enterprise accounts make their payments using other methods. For more information, see [AUTOTITLE](/billing/reference/supported-payment-methods).

## Managing payment information

{% data reusables.billing.manage-payment-info %}

### Troubleshooting payment method issues

If you encounter issues when adding or updating a payment method, you can try the following:

1. Retry adding your payment method.
1. Try adding a new payment method.
1. Contact {% data variables.contact.github_support %} or your customer representative for additional assistance.

## Adding information to your receipts

You can add contact or tax information to your personal account's or organization's receipts, such as your full business name, VAT/GST identification number, or address of record. This information is included on every receipt, regardless of the paid product purchased.

For security reasons, do not include confidential financial information, such as credit card numbers.

### Personal account receipts

{% data reusables.user-settings.access_settings %}
1. In the "Access" section of the sidebar, click **{% octicon "credit-card" aria-hidden="true" aria-label="credit-card" %} Billing & Licensing**.
1. From the list of "Billing & licensing" pages, click **Payment information**.
1. To the right of "Additional information", click **Add information** and add your contact or tax information.

### Organization receipts

1. In the upper-right corner of any page on {% data variables.product.prodname_dotcom %}, click your profile picture.
1. Click **Your organizations**, then next to the organization, click **Settings**.
1. In the organization sidebar, click **{% octicon "credit-card" aria-hidden="true" aria-label="credit-card" %} Billing & Licensing**.
1. From the list of "Billing & licensing" pages, click **Payment information**.
1. To the right of "Additional information", click **Add information** and add your contact or tax information.

## Viewing payment history

You can view your payment history, including the date, amount, and payment method. You can also download past payments.

1. Display the **{% octicon "credit-card" aria-hidden="true" aria-label="credit-card" %} Billing & Licensing** pages.
1. Click **Payment history** to show details of payments.
1. To view the receipt for a payment, click {% octicon "eye" aria-label="View receipt" %}.
1. To download a receipt or invoice, click {% octicon "download" aria-label="Download" %} under "Receipt" or "Invoice".

If an issued receipt or invoice has an incorrect or missing recipient name, company name, or address, contact {% data variables.contact.contact_support_page %} for review and possible correction. This applies even when your saved billing information is correct.

Follow Support's instructions to obtain any corrected copy. If a regenerated receipt or invoice is available in **Payment history**, download it using the steps above.

## Managing billing contacts

Organizations and enterprises can add contacts to receive emails with billing notifications for payments, budget threshold alerts, and included usage alerts. One contact is the primary billing contact.

For enterprise accounts, invoice emails are sent to enterprise owners, billing managers, and all billing contacts, including both primary and additional contacts. Designating a primary billing contact does not make that contact the sole recipient of invoice emails.

Organization owners and billing managers can manage their organization's billing contacts. Enterprise owners and billing managers can manage their enterprise's billing contacts. Billing for enterprise-owned organizations is managed at the enterprise level.

Verify your billing contacts to confirm that you control their email addresses. You can use a shared mailbox, such as your finance team's email address. The person completing verification must have access to the mailbox. They must also be signed in to {% data variables.product.prodname_dotcom %} as a member or billing manager of the organization or enterprise.

New or changed addresses keep the capitalization you type. Surrounding whitespace is removed, and addresses are compared without regard to capitalization. Dots and `+` tags are significant, so type the exact address you want to use.

### Organization billing contacts

1. Display the **{% octicon "credit-card" aria-hidden="true" aria-label="credit-card" %} Billing & Licensing** page for the organization.
1. Click **Additional billing details**.
1. In the "Email recipients" table, click **Add**.
1. Type an email address, then click **Add**.
1. If the address is not automatically verified, complete [billing contact verification](#verifying-a-billing-contact).

### Enterprise billing contacts

1. Display the **{% octicon "credit-card" aria-hidden="true" aria-label="credit-card" %} Billing and Licensing** page for the enterprise.
1. Click **Billing contacts**.
1. In the "Email contacts" section, click **Add**.
1. Type an email address, then click **Add**.
1. If the address is not automatically verified, complete verification using the instructions below.

### Verifying a billing contact

When you add a billing contact, the address is automatically verified if it matches a verified email on an organization owner's account or, for enterprise billing contacts, an enterprise owner's account. No verification email is sent in this case.

Otherwise, {% data variables.product.prodname_dotcom %} sends a verification email to the address. The contact is labeled "Unverified" until verification is complete. Follow the steps below to verify it.

1. Open the verification email in the billing contact's mailbox.
1. Follow the link in the email. Sign in as a member or billing manager of the organization or enterprise.
1. Check that the confirmation page shows the expected organization or enterprise and email address.
1. Click **Verify billing email**. Opening the link alone does not verify the address.

Verification applies to the address for that organization or enterprise only. Verifying an address for one account does not verify it for other organizations or enterprises. A verified contact does not lose verification solely because an email bounces.

If any primary or additional billing contact is unverified, the billing page displays a reminder. This reminder does not prevent you from using the billing page.

### Changing the primary billing contact

You must verify an address before making it the primary billing contact. You cannot edit the primary address directly. To replace it, add and verify the new address first.

1. Open the billing contacts page for your organization or enterprise.
1. If the new address is not listed, add it as a billing contact. If the address is not verified, complete verification.
1. Next to the verified contact, select {% octicon "kebab-horizontal" aria-label="Show options" %}, then click **Mark as primary**.

For organizations, use billing contacts rather than the organization's profile settings or REST API to change the primary billing email address.

### Removing a billing contact

You cannot remove the current primary billing contact. First mark another verified contact as primary. You can remove additional contacts whether or not they are verified.

1. Open the billing contacts page for your organization or enterprise.
1. Next to the contact, select {% octicon "kebab-horizontal" aria-label="Show options" %}, then click **Remove**.
1. Confirm that you want to remove the contact.

### Billing email delivery while verification is pending

Verification status does not block delivery to billing contacts. Primary and additional billing contacts continue to receive billing emails even if they are labeled "Unverified".

However, you must verify an address before selecting it as a new primary billing contact.

### Troubleshooting billing email verification

If a contact is still labeled "Unverified", check the mailbox's spam or junk folder.

To request another email, open the contact's options menu and click **Resend verification**. This option is also available for an unverified primary contact. Wait at least five minutes between requests for the same address.

Verification links expire after 24 hours. If a link is invalid or expired, request another email and follow the new link. Resending a verification email invalidates earlier links for that contact.

If you cannot verify the address, check that you are signed in as a member or billing manager of the correct organization or enterprise. Access to the mailbox alone is not enough.

If an additional contact's address is incorrect, remove the contact and add the correct address instead. To correct a primary address, add and verify the new address. Then mark it as primary before removing the old contact.

If you did not expect a verification email, ignore it. Do not click **Verify billing email**.
