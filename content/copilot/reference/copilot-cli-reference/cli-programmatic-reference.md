---
title: GitHub Copilot CLI programmatic reference
shortTitle: CLI programmatic reference
intro: 'Find options for running {% data variables.copilot.copilot_cli_short %} programmatically.'
versions:
  feature: copilot
category:
  - Author and optimize with Copilot # Copilot discovery page
  - Configure Copilot CLI # Copilot CLI bespoke page
contentType: reference
docsTeamMetrics:
  - copilot-cli
---

In addition to running {% data variables.copilot.copilot_cli_short %} interactively, you can also pass a prompt directly to the CLI in a single command, without entering an interactive session. This allows you to use {% data variables.product.prodname_copilot_short %} programmatically in scripts, CI/CD pipelines, and automation workflows. For more information, see [AUTOTITLE](/copilot/how-tos/copilot-cli/automate-copilot-cli/run-cli-programmatically).

This article describes command-line options and environment variables that are particularly relevant when running {% data variables.copilot.copilot_cli_short %} programmatically.

To see a complete list of the available options, see [AUTOTITLE](/copilot/reference/copilot-cli-reference/cli-command-reference#command-line-options) or enter the following command in your terminal:

```shell copy
copilot help
```

## Command line options

There are a number of command-line options that are particularly useful when running {% data variables.copilot.copilot_cli_short %} programmatically.

| Option | Description |
|--------|-------------|
| `-p PROMPT`, `--prompt=PROMPT` | Execute a prompt in non-interactive mode. The CLI exits after completion, with a nonzero status if the run is interrupted or the model returns a completely empty final response. Interruptions exit with status `130` for <kbd>Ctrl</kbd>+<kbd>C</kbd> and `143` for `SIGTERM`, including during startup. The exit summary includes a `copilot --resume=SESSION-ID` hint for continuing the session. Use `@` followed by a file or directory path in the prompt to include it as context, for example `copilot -p "Explain @src/app.js"`. |
| `-s`                          | Suppress stats and decoration, outputting only the agent's response. Ideal for piping output in scripts. |
| `--add-dir=DIRECTORY`         | Add a directory to the allowed-paths list. This can be used multiple times to add multiple directories. Useful when the agent needs to read/write outside the current working directory. |
| `--agent=AGENT`               | Specify a {% data variables.copilot.copilot_custom_agent_short %} to use. |
| `--allow-all` (or `--yolo`)   | Allow the CLI all permissions. Equivalent to `--allow-all-tools --allow-all-paths --allow-all-urls`. |
| `--allow-all-paths`           | Disable file-path verification entirely. Simpler alternative to `--add-dir` when path restrictions aren't needed. |
| `--allow-all-tools`           | Allow every tool to run without explicit permission for each tool. |
| `--allow-all-urls`            | Allow access to all URLs without explicit permission for each URL. |
| `--allow-tool=TOOL ...`       | Selectively grant permission for a specific tool. For multiple tools, use a quoted, comma-separated list. |
| `--allow-url=URL ...`         | Allow the agent to fetch a specific URL or domain. Useful when a workflow needs web access to known endpoints. For multiple URLs, use a quoted, comma-separated list. |
| `--assisted-approval`         | Turn on {% data variables.copilot.assisted_permissions %} for the run, so that a safety review can approve eligible permission requests. Only valid for non-interactive runs. See [Using {% data variables.copilot.assisted_permissions %}](#using-assisted-permissions) below. |
| `--attachment=PATH ...`       | Attach a file (image or native document) to the initial prompt. Only valid in non-interactive mode. Can be used multiple times to attach multiple files. |
| `--available-tools=TOOL ...`  | Restrict the model to only the tools you list; all other tools are unavailable. Useful for tightly scoping what the agent can do in an automated workflow. For multiple tools, use a quoted, comma-separated list. |
| `--deny-tool=TOOL ...`        | Deny a specific tool. Useful for restricting what the agent can do in a locked-down workflow. For multiple tools, use a quoted, comma-separated list. |
| `--deny-url=URL ...`          | Deny access to a specific URL or domain. Takes precedence over `--allow-url`. For multiple URLs, use a quoted, comma-separated list. |
| `--excluded-tools=TOOL ...`   | Remove specific tools from those available to the model. For multiple tools, use a quoted, comma-separated list. |
| `--fleet`                     | Run the prompt in fleet mode, so {% data variables.product.prodname_copilot_short %} uses parallel subagents to work on separate parts of the task. Combine with `-p` for non-interactive automation, `-i` for an interactive session, or a piped prompt. Not supported in ACP server mode. See [AUTOTITLE](/copilot/how-tos/copilot-cli/use-copilot-cli/speed-up-task-completion). |
| `--model=MODEL`               | Choose the AI model (for example, `gpt-6-astra` or `claude-haiku-4.5`). Useful for pinning a model in reproducible workflows. See [Choosing a model](#choosing-a-model) below. |
| `--no-ask-user`               | Prevent the agent from pausing to seek additional user input. |
| `--no-auto-update`            | Disable automatic CLI updates and prevent a newer cached version from running instead of the installed version. |
| `--output-format=FORMAT`      | Set the output format: `text` (the default) or `json`. With `json`, the CLI emits JSONL (one JSON object per line), which is convenient for parsing the agent's output in scripts. |
| `--secret-env-vars=VAR ...`   | An environment variable whose value you want redacted in output. For multiple variables, use a quoted, comma-separated list. Essential for preventing secrets being exposed in logs. The values in the `GITHUB_TOKEN` and `COPILOT_GITHUB_TOKEN` environment variables are redacted by default. |
| `--trust-folder`              | Trust the working directory's hooks, workspace MCP servers, and repository plugin settings for a single new non-interactive session (`-p` or piped standard input). The trust is not saved to `trustedFolders`, does not extend to parent or sibling directories, and does not grant tool, path, or URL permissions. Managed policy still applies. Cannot be combined with `--resume`, `--continue`, or `--session-id`. Only use this for configuration you have reviewed. |
| `--share=PATH`                | Export the session transcript to a markdown file after non-interactive completion (defaults to `./copilot-session-<ID>.md`). Useful for auditing or archiving what the agent did. Note that session transcripts may contain sensitive information. |
| `--share-gist`                | Publish the session transcript as a secret GitHub gist after completion. Convenient for sharing results from CI. Note that session transcripts may contain sensitive information. |

## Running dynamic workflows

Use `copilot workflow run WORKFLOW-NAME` to run a dynamic workflow from a script. To find out about dynamic workflows, see [AUTOTITLE](/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/dynamic-workflows).

Use `--args` for inline JSON or an `@`-prefixed JSON file path. Arguments are not read from standard input.

```shell copy
copilot workflow run WORKFLOW-NAME \
  --args @workflow-input.json \
  --silent --output-format json
```

Configure authentication and grant the required tool permissions before running the command. Shared options such as `--model`, `--allow-tool`, `--allow-url`, and `--add-dir` apply. The command does not display permission approval prompts. Prompt and session-mode options such as `-p`, `-i`, `--agent`, `--fleet`, `--autopilot`, `--resume`, and `--continue` are not supported with `workflow run`.

Project extensions are loaded only from trusted folders or with an explicit opt-in. In automation, `GITHUB_COPILOT_PROMPT_MODE_EXTENSIONS=true` permits loading project extensions for that invocation. Only enable this for repository code you trust. It does not grant tool permissions.

For all workflow-specific options, see [AUTOTITLE](/copilot/reference/copilot-cli-reference/cli-command-reference#using-copilot-workflow-run).

### Workflow output

With `--output-format json`, standard output uses JSONL. When the run finishes or stops, the final record has the following fields. Add `--silent` to suppress progress and other event records.

| Field | Description |
| ----- | ----------- |
| `type` | Always `workflow.result`. |
| `data.name` | The workflow name. |
| `data.run.runId` | The run's identifier. |
| `data.run.status` | The final run status: `completed`, `halted`, `paused`, `cancelled`, or `error`. |
| `data.run.result` | The returned value, if any. Omitted when `--result-file` is supplied. |
| `data.run.pauseInfo`, `data.run.reason`, `data.run.error`, `data.run.failure` | Additional details about why a run paused or stopped, when available. |
| `data.resultFile` | The requested result-file path, included only after the result file has been written successfully. |

With `--result-file PATH`, the file contains only the returned value, as JSON. A paused, failed, or interrupted run does not replace an existing result file. A completed run that returns no value does not write a result file.

Errors and diagnostics for runs that do not complete are written to standard error, including in silent mode. An error before the workflow starts, or an interruption, can end the command without a final JSON record.

### Workflow exit codes

| Exit code | Meaning |
| --------- | ------- |
| `0` | The workflow completed successfully and any requested result file was written successfully. A workflow that returns no value can also complete successfully without creating a result file. |
| `1` | The run did not complete, including a pause, a limit that stopped the run, cancellation, or failure. Also used for general command errors, such as invalid command-line syntax or a failure to save the result. |
| `2` | The workflow was not found, or its arguments could not be read, parsed as JSON, or validated against the workflow's accepted inputs. |
| `130` | The command was interrupted by `SIGINT` or `SIGTERM`, for example by pressing <kbd>Ctrl</kbd>+<kbd>C</kbd>. |

Check the exit code before consuming a result file. An earlier result file may still exist after an unsuccessful run. A final record with `data.run.status` set to `completed` does not guarantee the result file was saved successfully.

## Tools for the `--allow-tool` option

You can specify various kinds of tools with the `--allow-tool` option.

| Kind of tool  | What it controls |
|---------------|------------------|
| shell  | Executing shell commands. |
| write  | Creating or modifying files. |
| read   | Reading files or directories. |
| url    | Fetching content from a URL. |
| memory | Storing new facts to the agent's persistent memory. This does not affect using existing memories. See [AUTOTITLE](/copilot/concepts/prompting-and-context/copilot-memory). |
| MCP-SERVER | Invoking tools from a specific MCP server. Use the server's configured name as the identifier—for example, `github`. See [AUTOTITLE](/copilot/how-tos/copilot-cli/customize-copilot/add-mcp-servers). |

### Tool filters

The `shell`, `write`, `url`, and MCP server tool kinds allow you to specify a filter, in parentheses, to control which specific tools are allowed.

<!-- markdownlint-disable -->
| Kind of tool | Example | Explanation of the example |
|------|---------|---------|
| **shell** | `shell(git:*)` | Allow all Git subcommands (`git push`, `git status`, etc.). |
| | `shell(npm test)` | Allow the exact command `npm test`. |
| **write** | `write(.github/copilot-instructions.md)` | Allow the CLI to write to this specific path. |
| | `write(README.md)` | Allow the CLI to write to any file whose path ends with `/README.md`. |
| **url** | `url(github.com)` | Allow the CLI to access HTTPS URLs on github.com. |
| | `url(http://localhost:3000)` | Allow the CLI to access the local dev server with explicit protocol and port. |
| | `url(https://*.github.com)` | Allow the CLI to access any {% data variables.product.github %} subdomain (for example, `api.github.com`). |
| | `url(https://docs.github.com/copilot/*)` | Allow access to {% data variables.product.prodname_copilot_short %} documentation at this site. |
| **MCP-SERVER** | `github(create_issue)` | Allow only the `create_issue` tool from the `github` MCP server. |
<!-- markdownlint-enable -->

> [!NOTE]
> Wildcards are only supported for `shell` to match all subcommands of a specified tool, and for `url` at the start of the host name to match any subdomain, or at the end of a path to match any path suffix—as shown in the preceding table.

## Environment variables

You can use environment variables to configure various aspects of the CLI's behavior when running programmatically. This is particularly useful for setting configuration in CI/CD workflows or other automated environments where you may not want to specify certain options directly in the command line.

| Variable              | Description   |
| --------------------- | ------------- |
| `COPILOT_ALLOW_ALL`   | Set to `true` for full permissions |
| `COPILOT_ASSISTED_APPROVAL` | Set to `true` to turn on {% data variables.copilot.assisted_permissions %} for a non-interactive run |
| `COPILOT_MODEL`       | Set the model (for example, `gpt-6-astra`, `claude-haiku-4.5`) |
| `COPILOT_HOME`        | Set the directory for the CLI configuration file (`~/.copilot` by default) |
| `COPILOT_AUTO_UPDATE` | Set to `false` to disable automatic updates and prevent a newer cached CLI version from running instead of the installed version. Useful in CI and other automated environments where you want to pin the CLI version. |
| `COPILOT_GITHUB_TOKEN`| Authentication token (highest precedence) |
| `COPILOT_GH_HOST`     | {% data variables.product.github %} hostname for {% data variables.copilot.copilot_cli_short %} only. Overrides `GH_HOST` and supplies the default host for `copilot login` when `--host` is omitted. |
| `GH_HOST`            | {% data variables.product.github %} hostname for both {% data variables.product.prodname_cli %} and {% data variables.copilot.copilot_cli_short %}. Used by `copilot login` when `--host` and `COPILOT_GH_HOST` are not set. If `GH_HOST` is also unset, sign-in defaults to `https://github.com`. |
| `GH_TOKEN`            | Authentication token (second precedence) |
| `GITHUB_TOKEN`        | Authentication token (third precedence). In {% data variables.product.prodname_github_codespaces %}, the automatically injected token does not take precedence over an account authenticated with `/login`. An explicitly exported token retains its usual precedence. |
| `GITHUB_COPILOT_PROMPT_MODE_EXTENSIONS` | Set to `true` to allow project extensions to load for a prompt or direct workflow run. Only use this for repository code you trust. This does not grant tool permissions. |

For full details of environment variables for {% data variables.copilot.copilot_cli_short %}, use the command `copilot help environment` in your terminal.

## Pinning the CLI version

To downgrade or install a specific version, use `npm install -g @github/copilot@VERSION`, replacing `VERSION` with the release version, or download the release directly. See [`github/copilot-cli` releases](https://github.com/github/copilot-cli/releases).

Start the CLI with `--no-auto-update` or `COPILOT_AUTO_UPDATE=false` to keep using that version. Otherwise, a newer version in the package cache can run instead, and automatic updates can download the latest version again.

## Using {% data variables.copilot.assisted_permissions %}

In a non-interactive run there is nobody available to answer approval prompts. Without any permission options, requests that need approval are denied, and {% data variables.product.prodname_copilot_short %} often can't finish the task. With `--allow-all-tools`, you grant blanket tool permissions without a model safety review.

The `--assisted-approval` option is the middle ground. A safety review can assess eligible requests that aren't already resolved by existing permissions:

* If the review judges the request to be safe, it's approved automatically and {% data variables.product.prodname_copilot_short %} continues.
* If the review requires your approval, the request is denied and the reason is passed back to {% data variables.product.prodname_copilot_short %}, so that it can try a different approach to complete the task.

Existing deny rules, mandatory approval requirements, and sandbox protections still apply. Requests that still require your approval are denied in non-interactive runs.

For more information about how the safety review works, and which model is used, see [AUTOTITLE](/copilot/concepts/customizations/allowing-safe-commands).

```shell copy
copilot -p "Fix the failing tests" --assisted-approval
```

You can set the `COPILOT_ASSISTED_APPROVAL` environment variable to `true` instead of using the option. This is useful in automated environments where you can't easily change the command that's run.

### Things to be aware of

* **The option is only valid for non-interactive runs.** These are runs that use `-p` or `--prompt`, and runs in an environment with no terminal attached, such as a CI/CD workflow. If you use `--assisted-approval` when starting an interactive session, the CLI exits with an error.

* **It overrides `--allow-all-tools` when successfully enabled.** Tool requests use {% data variables.copilot.assisted_permissions %} instead of blanket tool approval. However, `--allow-all-paths` and `--allow-all-urls`—including when they're set by `--allow-all` or `--yolo`—are unaffected, so file and URL access can still be unrestricted.

* **Check for a warning if the run must not proceed without a safety review.** If {% data variables.copilot.assisted_permissions %} can't be turned on, because your enterprise settings block it for example, the CLI writes a warning to standard error and continues. It does not cancel a separate `--allow-all-tools` option that you supplied, so tool requests may still be approved without a safety review.

## Choosing a model

When you send a prompt to {% data variables.copilot.copilot_cli_short %} in non-interactive mode, the model that the CLI uses to generate a response is shown in the response output (if the `-s`, or `--silent`, option is not used).

You can use the `--model` option to specify which AI model the CLI should use. This allows you to choose a model that is best suited to your prompt, balancing factors like speed, cost, and capability.

For example, for straightforward tasks, such as explaining some code or generating a summary, you might choose a fast, lower cost model such as a Claude Haiku model:

```bash copy
copilot -p "What does this project do?" -s --model claude-haiku-4.5
```

For more complex tasks that require deeper reasoning—such as debugging or refactoring code—you might choose a more powerful model, such as a GPT Codex model:

```bash copy
copilot -p "Fix the race condition in the worker pool" \
  --model gpt-5.3-codex \
  --allow-tool='write, shell'
```

> [!NOTE]
> To see the model strings for all available models, run the `/model` command in an interactive {% data variables.copilot.copilot_cli_short %} session. For the full list of models and the clients that support them, see [AUTOTITLE](/copilot/reference/ai-models/supported-models).

Alternatively, you can set the `COPILOT_MODEL` environment variable to specify a model for the duration of the shell session.

To persist a model selection across shell sessions, you can set the `model` key in the CLI configuration file. This file is located at `~/.copilot/settings.json` (or `$COPILOT_HOME/settings.json` if you have set the `COPILOT_HOME` environment variable). Some models also allow you to set a reasoning effort level, which controls how much time the model spends thinking before responding.

```json copy
{
  "model": "gpt-5.3-codex",
  "effortLevel": "low"
}
```

> [!TIP]
> Use `/model --global` in an interactive session to save a default model for future sessions. Without a scope option, `/model` changes only the current session.

### Model precedence

When determining which model to use for a given prompt, the CLI checks for model specifications in the following order of precedence (from highest to lowest):

* Where a custom agent is used and sets `model-policy: required`: the model specified in the custom agent definition.
* The `--model` command line option.
* Where a custom agent is used: the model specified in the custom agent definition (if any).
* The `COPILOT_MODEL` environment variable.
* The `model` key in the configuration file (`~/.copilot/settings.json` or `$COPILOT_HOME/settings.json`).
* The CLI's default model.

## Using custom agents

You can delegate work to a specialized agent by using the `--agent` option. For more information, see [AUTOTITLE](/copilot/how-tos/copilot-cli/customize-copilot/create-custom-agents-for-cli).

In this example, the `code-review` agent is used. This requires that a custom agent has been created with this name.

```bash
copilot -p "Review the latest commit" \
  --allow-tool='shell' \
  --agent code-review
```

## Further reading

* [AUTOTITLE](/copilot/how-tos/copilot-cli)
* [AUTOTITLE](/copilot/reference/copilot-cli-reference/cli-command-reference)
* [AUTOTITLE](/copilot/reference/copilot-cli-reference/cli-plugin-reference)
