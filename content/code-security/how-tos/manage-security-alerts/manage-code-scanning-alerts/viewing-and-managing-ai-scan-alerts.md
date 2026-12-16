---
title: Viewing and managing AI Scan alerts on your repository's default branch
shortTitle: 'Manage {% data variables.product.prodname_ai_scan %} backlog alerts'
intro: 'Run an {% data variables.product.prodname_ai_scan %}, review the alerts in your {% data variables.product.prodname_code_scanning %} backlog, and check fixes for security vulnerabilities.'
allowTitleToDifferFromFilename: true
permissions: 'People with **write** access can run on-demand scans. Repository administrators and security managers can enable weekly scans.'
versions:
  feature: ai-scan-for-repositories
contentType: how-tos
category:
  - Find and fix code vulnerabilities
---

> [!NOTE]
> {% data reusables.code-scanning.ai-scan-for-repositories-preview %}

## Prerequisites

{% data variables.product.prodname_ai_scan_for_repositories %} must be enabled for your repository. See [AUTOTITLE](/code-security/concepts/code-scanning/ai-scan-for-repositories#enabling-ai-scan-for-repositories).

## Scheduling weekly scans

Repository administrators and security managers can turn on weekly scans for a repository. This keeps the security backlog current without requiring you to start each scan manually. Weekly scans are off by default. Each run scans the repository's default branch and uses {% data variables.product.prodname_ai_credits_short %} and {% data variables.product.prodname_actions %} minutes.

To spread scans across the week, the first weekly scan runs at a random time within seven days of turning on the schedule. After that, the repository is scanned at the same day and time each week. Scheduled scans do not start between 00:00 and 03:00 UTC. If you turn weekly scans off and on again, a new first scan time is chosen.

To get results sooner, [start a scan on demand](#running-a-scan). Organization owners and security managers can also start scans for up to 20 repositories at once at the organization level.

{% data reusables.repositories.navigate-to-repo %}
{% data reusables.repositories.sidebar-settings %}
{% data reusables.repositories.navigate-to-code-security-and-analysis %}
1. Turn on **Weekly scan** in the "{% data variables.product.UI_code_security_scanning %}" section, under "{% data variables.product.prodname_ai_scan_for_repositories %}".

To stop weekly scans, turn off **Weekly scan**.

## Running a scan

You can start an on-demand scan of your repository's default branch even when weekly scans are on. You can't start another scan while one is in progress.

{% data reusables.repositories.navigate-to-repo %}
{% data reusables.repositories.sidebar-security %}
{% data reusables.repositories.sidebar-code-scanning-alerts %}
1. Open the **{% data variables.product.prodname_ai_scan %}** dropdown in the top-right corner.
1. Select **Start scan**.
1. Wait for the scan to complete.

## Checking scan status

On the repository's {% data variables.product.prodname_code_scanning %} page, open the **{% data variables.product.prodname_ai_scan %}** dropdown. Under "Standard scan," the panel shows the last scan's status and completion time, if available. It also indicates whether the scan was scheduled or started on demand, when that information is available. If weekly scans are on, the panel shows when the next scan is scheduled.

If a scheduled run is skipped, the next run stays on the weekly schedule. A run can be skipped if another scan is already running, no {% data variables.product.prodname_ai_credits_short %} are available, no billing owner is selected, or {% data variables.product.prodname_actions %} is disabled for the repository.

## Viewing {% data variables.product.prodname_ai_scan %} alerts

When the scan finishes, its findings appear in the {% data variables.product.prodname_code_scanning %} alert list. Filter the list by the **{% data variables.product.prodname_ai_scan %}** tool to review them.

Use the existing alert assessment and remediation workflows:

* To review and prioritize findings, see [AUTOTITLE](/code-security/how-tos/manage-security-alerts/manage-code-scanning-alerts/assess-alerts).
* To fix alerts manually or with {% data variables.product.prodname_copilot_short %}, see [AUTOTITLE](/code-security/how-tos/manage-security-alerts/manage-code-scanning-alerts/resolve-alerts).

## Checking fixes and closing alerts

Merging a potential fix into the default branch does not trigger a scan. To check whether the fix resolves the alert, wait for the next weekly scan if one is scheduled, or [start a scan on demand](#running-a-scan).

During {% data variables.release-phases.public_preview %}, an alert only closes automatically after a new scan if the fix changes the exact line of code that triggered the alert. Otherwise, you must manually close the alert.
