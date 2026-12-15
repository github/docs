---
title: Pull request artifacts
shortTitle: Pull request artifacts
intro: Find availability, supported content types, and publishing options for pull request artifacts.
versions:
  fpt: '*'
  ghec: '*'
contentType: reference
category:
  - Review pull requests
---

> [!NOTE]
> {% data reusables.pull_requests.artifacts-preview %}

## Availability

Pull request artifacts are available on {% data variables.product.prodname_dotcom_the_website %}, through the REST API, and through {% data variables.product.prodname_cli %}.

## Example uses

You can use artifacts to share:

* Before-and-after screenshots or walkthrough videos that demonstrate a UI change.
* Architecture diagrams or code tours that explain how a change fits into a system.
* Test results, performance analysis, or other reports that show what was checked.
* Code review summaries, such as an overview of findings published by {% data variables.copilot.copilot_code-review_short %}, that help reviewers identify where to focus their attention.

Agents and other tools can also read artifacts for additional context, such as evidence to investigate a regression, suggest an improvement, or confirm a fix.

## Artifacts tab

Pull request artifacts keep supporting evidence together in a pull request's **Artifacts** tab, instead of spreading it across conversation comments. People, apps, workflows, and agents can publish artifacts for reviewers to read.

## Supported content types

An artifact is a Markdown or HTML document attached to a pull request. Markdown reports can include screenshots or videos as attachments. HTML documents can present rendered reports.

## Publishing options

You can publish artifacts with the REST API, the `gh-pr-artifact` extension for {% data variables.product.prodname_cli %}, or an agent connected to {% data variables.product.github %} MCP Server. For instructions, see [AUTOTITLE](/pull-requests/how-tos/review-pull-requests/adding-artifacts-to-a-pull-request).

### {% data variables.product.prodname_cli %} extension

The `gh-pr-artifact` extension requires {% data variables.product.prodname_cli %} to be installed and authenticated.

Publishing with the same name updates your existing artifact rather than creating a separate artifact.

The `gh pr-artifact publish` command accepts these arguments:

| Argument | Description |
| --- | --- |
| `PULL-REQUEST-URL` | URL of the pull request that the report describes. |
| `--name NAME` | Name of the artifact to create or update. |
| `--body-file FILE` | Markdown file containing the report. |
| `--attach FILE` | File referenced in the Markdown report, such as a screenshot or video. Supply this option for each attachment. |
| `--commit COMMIT-OID` | Full commit ID to associate with the artifact instead of the pull request's current head commit. |
| `HTML-FILE` | Positional HTML file to publish as a rendered report, for example `report.html`. |

### {% data variables.product.github %} MCP Server

Pull request artifacts require {% data variables.product.github %} MCP Server v2.3.0 or later and an agent that can use its tools. The `pull_request_artifacts` feature is off by default, including in Insiders mode.

For a local server, use the `--features=pull_request_artifacts` option or set the `GITHUB_FEATURES` environment variable to `pull_request_artifacts`.

Read-only mode exposes only the tool for reading artifacts. Enabling the feature does not grant additional repository permissions.

For configuration details, see [Pull request artifacts in the {% data variables.product.github %} MCP Server documentation](https://github.com/github/github-mcp-server/blob/v2.3.0/docs/feature-flags.md#pull-request-artifacts).

## Commit association

An artifact can be associated with a specific commit, so reviewers can identify the version of the change that the evidence describes.

By default, the `gh-pr-artifact` extension associates the artifact with the pull request's current head commit. To select a specific commit, add `--commit COMMIT-OID`, replacing `COMMIT-OID` with the full commit ID.
