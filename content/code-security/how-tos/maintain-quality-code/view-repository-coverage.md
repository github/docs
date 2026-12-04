---
title: Viewing code coverage for your repository
shortTitle: View repository coverage
allowTitleToDifferFromFilename: true
intro: 'Track whether code coverage on your default branch is improving or regressing over time.'
versions:
  feature: code-quality
product: '{% data reusables.gated-features.code-quality-availability %}'
permissions: '{% data reusables.permissions.code-quality-see-repo-findings %}'
contentType: how-tos
category:
  - Improve code quality
---

> [!NOTE]
> {% data reusables.code-quality.coverage-overview-preview-note %}

## Prerequisites

* {% data variables.product.prodname_code_quality_short %} is enabled for your repository.
* Code coverage is configured for your repository. See [AUTOTITLE](/code-security/how-tos/maintain-quality-code/set-up-code-coverage).

## Viewing code coverage

The **Code coverage** overview shows a snapshot of your repository's coverage at a glance, highlighting the current line coverage and trends over time.

{% data reusables.code-quality.dashboard-navigation-repo %}
{% data reusables.code-quality.dashboard-all-findings %}
1. In the top right corner of the "Code coverage" score card, click **View insights**.
1. To understand current coverage on your default branch, review the "Total line coverage" percentage:
   * The line coverage percentage represents the number of lines covered by tests divided by the total number of executable lines, expressed as a percentage. If you upload multiple reports, each line is counted once. See [How total line coverage is calculated](/code-security/reference/code-quality/code-coverage#how-total-line-coverage-is-calculated).
   * If a coverage goal is set, compare this percentage with the goal to see whether your coverage meets it.
1. To see whether coverage is improving or declining over time, review the "Line coverage over time" line graph. Use the time period dropdown to select the last 14, 30, or 90 days.
1. Optionally, to filter the results, use both the `language` and `label` filters to select the coverage you want to review. You must use both filters.
1. To set a coverage goal, to the right of "Total line coverage", click {% octicon "gear" aria-label="Change coverage goal" %} and enter the desired percentage.

## Next steps

To improve coverage in the files that need it most, use {% data variables.product.prodname_copilot_short %} to write tests. See [AUTOTITLE](/copilot/tutorials/copilot-cookbook/testing-code).
