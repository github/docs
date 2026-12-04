---
title: GitHub Code Quality
shortTitle: GitHub Code Quality
allowTitleToDifferFromFilename: true
intro: '{% data variables.product.prodname_code_quality %} catches quality issues before merge, delivers one-click {% data variables.product.prodname_copilot_short %}-powered fixes inline, and checks your code coverage.'
product: '{% data reusables.gated-features.code-quality-availability %}'
versions:
  feature: code-quality
contentType: concepts
docsTeamMetrics:
  - code-quality
audience:
  - driver
redirect_from:
  - /code-security/code-quality/concepts/about-code-quality
  - /code-security/code-quality/concepts
  - /code-security/code-quality
  - /code-security/concepts/about-code-quality
category:
  - Improve code quality
---

{% data variables.product.prodname_code_quality %} helps you keep your codebase healthy in two ways:

* **{% data variables.product.prodname_code_quality_short %} findings** identify reliability and maintainability issues in your code, with {% data variables.product.prodname_copilot_short %}-powered fixes you can apply in one click.
* **Code coverage** shows how much of your code your tests run, so you can find untested code and track whether coverage is improving over time.

## {% data variables.product.prodname_code_quality_short %} findings

{% data variables.product.prodname_code_quality_short %} analyzes your code with deterministic {% data variables.product.prodname_codeql %} rules and AI-powered analysis. Findings appear in two places:

* **On pull requests**, {% data variables.product.prodname_codeql %} rules detect known anti-patterns and post findings as inline comments with one-click fixes, before code is merged. You can enforce quality thresholds with rulesets to block pull requests that don't meet your criteria, so new quality debt doesn't accumulate.
* **On the default branch**, rules-based scans identify existing quality debt across your codebase, with autofixes you can apply directly or assign to {% data variables.copilot.copilot_cloud_agent %} to resolve on your behalf. AI-powered analysis also runs on recently changed files. It flags issues that fall outside existing rule sets, including in languages not yet covered by {% data variables.product.prodname_codeql %} queries. This helps you hold AI-generated code to the same bar as hand-written code.

Administrators can also review findings across repositories in security overview. They can see current quality posture across the organization, review how open findings have changed over time, and identify which repositories need attention. See [AUTOTITLE](/code-security/how-tos/maintain-quality-code/explore-code-quality).

> [!NOTE]
> On pull requests, {% data variables.product.prodname_code_quality_short %} posts rules-based {% data variables.product.prodname_codeql %} findings only. If you also want AI-powered reviews of your pull requests, you can enable {% data variables.copilot.copilot_code-review %} separately. See [AUTOTITLE](/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/code-review).

### Supported languages

{% data variables.product.prodname_code_quality_short %} performs rule-based analysis of the following languages using {% data variables.product.prodname_codeql %}:

{% data reusables.code-quality.codeql-supported-languages %}

{% data variables.product.prodname_code_quality_short %} also performs AI-powered analysis on your repository's recently changed code, including languages beyond those supported by rule-based queries.

## Code coverage

Code coverage measures what percentage of your code runs when your tests run. Code that your tests never run can hide bugs that only appear in production.

{% data variables.product.prodname_code_quality_short %} measures **line coverage**: the percentage of executable lines that at least one test runs.

### How code coverage works

To provide coverage data, a workflow runs your tests and uploads a Cobertura XML coverage report to {% data variables.product.github %}. You can set this up in two ways:

* **Automatic setup:** An AI-powered agent analyzes your repository and opens a pull request with a coverage workflow.
* **Manual setup:** You add steps to your own workflow that generate and upload the coverage report.

For instructions, see [AUTOTITLE](/code-security/how-tos/maintain-quality-code/set-up-code-coverage).

### Where coverage results appear

After you set up code coverage, results appear in two places:

* **On pull requests:** A comment compares the pull request's line coverage with the default branch and breaks down the change for each file. You can enforce coverage thresholds with rulesets to block pull requests that reduce coverage.
* **In the repository coverage overview ({% data variables.release-phases.public_preview %}):** A dashboard shows total line coverage as a percentage for your default branch and how it compares with your coverage goal. A graph shows whether coverage has improved or regressed over the last 14, 30, or 90 days.

For details about how line coverage is calculated, see [AUTOTITLE](/code-security/reference/code-quality/code-coverage).

## Availability and billing

Usage costs for {% data variables.product.prodname_code_quality %} are determined by:

* A per-seat license fee based on active committers.
* {% data variables.product.prodname_copilot_short %}-powered autofixes for findings in pull requests and on the default branch, alongside AI-powered detections on recently merged code, which consume {% data variables.product.prodname_ai_credits %} (no {% data variables.product.prodname_copilot_short %} license required).
* {% data variables.product.prodname_actions %} minutes for deterministic {% data variables.product.prodname_codeql %} scans, if you don't use self-hosted runners.

Optional features, such as delegating code quality remediation work to {% data variables.product.prodname_copilot_short %}, require a {% data variables.product.prodname_copilot_short %} license.

For more information, see [AUTOTITLE](/billing/concepts/product-billing/github-code-quality).

## Use cases

Here's what {% data variables.product.prodname_code_quality %} looks like in practice.

For developers and teams:

* **A developer opens a pull request** that introduces a reliability or maintainability issue. {% data variables.product.prodname_code_quality_short %} posts a comment explaining the issue and offers a one-click fix before the code is merged. The developer also sees a report of line coverage metrics, and can tell at a glance whether the pull request improves or reduces coverage compared to the default branch.
* **A team inherits a large codebase** with years of accumulated quality debt. {% data variables.product.prodname_code_quality_short %} scans the default branch, surfaces findings with autofixes on a dashboard, and the team assigns remediation work to {% data variables.product.prodname_copilot_short %} to open fix pull requests automatically.
* **A team adopts AI coding assistants** and needs assurance that generated code meets the same bar as hand-written code. AI-powered analysis catches issues in recently changed files that rule-based queries weren't written for, while {% data variables.product.prodname_codeql %} rules cover well-defined anti-patterns.

For administrators and leads:

* **An engineering lead sets coverage and quality thresholds** using rulesets. Pull requests that don't meet the criteria are blocked from merging, so no new quality or coverage debt accumulates.
* **An administrator needs visibility across repositories** for audits or compliance reporting. {% data variables.product.prodname_code_quality_short %} reports through the security overview alongside security tools, so they can see current quality posture across the organization, review how open findings have changed over time, and identify which repositories need attention. See [AUTOTITLE](/code-security/how-tos/maintain-quality-code/explore-code-quality).
* **A maintainer reports on code coverage**. The repository coverage overview shows current coverage on the default branch and whether it has improved or regressed over the last 14, 30, or 90 days. See [AUTOTITLE](/code-security/how-tos/maintain-quality-code/view-repository-coverage).

## Next steps

* Learn how to fix code quality findings on your pull request. See [AUTOTITLE](/code-security/tutorials/improve-code-quality/catch-issues-before-merge?utm_campaign=code-quality-ga-july-2026&utm_medium=docs&utm_source=docs-cq-intro-fix-on-pr).
