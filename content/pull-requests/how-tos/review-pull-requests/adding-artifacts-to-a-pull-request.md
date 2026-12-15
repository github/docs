---
title: Adding artifacts to a pull request
shortTitle: Add artifacts to PRs
intro: Give reviewers a dedicated place to find demos, analysis, and other evidence about a change.
versions:
  fpt: '*'
  ghec: '*'
contentType: how-tos
category:
  - Review pull requests
---

> [!NOTE]
> {% data reusables.pull_requests.artifacts-preview %}

Pull request artifacts keep supporting evidence together in a pull request's **Artifacts** tab, instead of spreading it across conversation comments. An artifact is a Markdown or HTML document attached to a pull request. People, apps, workflows, and agents can publish artifacts for reviewers to read.

Use artifacts to share demos, explanations, or reports, such as before-and-after screenshots, architecture diagrams, test results, or code review summaries. An artifact can be associated with a specific commit, so reviewers can identify the version of the change that the evidence describes. Check the commit association and the report's contents before relying on its conclusions.

## Viewing artifacts

1. On {% data variables.product.prodname_dotcom_the_website %}, navigate to a pull request.
1. Select the **Artifacts** tab.
1. Open an artifact to view its contents. If the artifact is associated with a commit, check which commit it describes before using it to evaluate the current changes.

> [!NOTE]
> The artifacts available on a pull request depend on what people and tools have published. Enabling the preview does not automatically create reports.

## Publishing artifacts

Use Markdown for written explanations and reports, or HTML for rendered reports. You can publish artifacts with the REST API, the `gh-pr-artifact` extension for {% data variables.product.prodname_cli %}, or an agent connected to {% data variables.product.github %} MCP Server. Workflows, including {% data variables.product.prodname_actions %} and agentic workflows, can also publish evidence to the pull request they describe.

For publishing requirements, command arguments, and commit association behavior, see [AUTOTITLE](/pull-requests/reference/pull-request-artifacts).

### Using {% data variables.product.prodname_cli %}

You need {% data variables.product.prodname_cli %} installed and authenticated. For setup instructions, see [AUTOTITLE](/github-cli/github-cli/quickstart).

1. Install the `gh-pr-artifact` extension:

   ```shell copy
   gh extension install github/gh-pr-artifact
   ```

1. Save your report as a Markdown file, such as `report.md`.
1. Publish the report. Replace `PULL-REQUEST-URL` with the URL of the pull request:

   ```shell copy
   gh pr-artifact publish PULL-REQUEST-URL \
     --name verification-report --body-file report.md
   ```

1. Open the pull request's **Artifacts** tab to review the published report.

To include screenshots or videos, reference the files in your Markdown report and supply each file with `--attach`. For example, a report can reference two screenshots:

```markdown
## Before

![Before the change](./screenshots/before.png)

## After

![After the change](./screenshots/after.png)
```

Publish the report and its screenshots with this command:

```shell copy
gh pr-artifact publish PULL-REQUEST-URL \
  --name ui-walkthrough --body-file report.md \
  --attach ./screenshots/before.png \
  --attach ./screenshots/after.png
```

To publish an HTML report, pass the HTML file:

```shell copy
gh pr-artifact publish PULL-REQUEST-URL report.html
```

### Using an agent with {% data variables.product.github %} MCP Server

You need {% data variables.product.github %} MCP Server v2.3.0 or later and an agent that can use its tools.

1. Enable the `pull_request_artifacts` feature in your server configuration.
1. Give your agent the pull request URL and a specific request. For example, if your agent can run your website and capture screenshots:

   ```text copy
   Capture before-and-after screenshots of the UI change in
   this pull request. Publish a Markdown artifact named
   "UI walkthrough" with both screenshots, a short note on
   what changed, and anything reviewers should look at.
   ```

1. Open the pull request's **Artifacts** tab to review the published report. Confirm what the agent actually checked and which commit it evaluated.

## Further reading

* [AUTOTITLE](/pull-requests/reference/pull-request-artifacts)
