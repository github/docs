---
title: GitHub Copilot CLI
shortTitle: Copilot CLI
allowTitleToDifferFromFilename: true
intro: 'Find out about using {% data variables.product.prodname_copilot_short %} from the command line.'
product: '{% data reusables.gated-features.copilot-cli %}'
versions:
  feature: copilot
contentType: concepts
category:
  - Learn about Copilot # Copilot discovery page
  - Learn about Copilot CLI # Copilot CLI bespoke page
redirect_from:
  - /copilot/concepts/agents/about-copilot-cli
  - /copilot/concepts/agents/copilot-cli/about-copilot-cli
  - /copilot/concepts/copilot-surfaces/about-copilot-cli
docsTeamMetrics:
  - copilot-cli
---

## Introduction

The command-line interface (CLI) for {% data variables.product.prodname_copilot %} allows you to use {% data variables.product.prodname_copilot_short %} directly from your terminal. You can use it to answer questions, write and debug code, and interact with {% data variables.product.prodname_dotcom_the_website %}. For example, you can ask {% data variables.product.prodname_copilot_short %} to make some changes to a project and create a pull request.

{% data variables.copilot.copilot_cli %} gives you quick access to a powerful AI agent, without having to leave your terminal. It can help you complete tasks more quickly by working on your behalf, and you can work iteratively with {% data variables.copilot.copilot_cli %} to build the code you need.

## Supported operating systems

* Linux
* macOS
* Windows from within PowerShell and [Windows Subsystem for Linux (WSL)](https://learn.microsoft.com/en-us/windows/wsl/about)

For installation instructions, see [AUTOTITLE](/copilot/how-tos/copilot-cli/set-up-copilot-cli/install-copilot-cli).

## Modes of use

{% data variables.copilot.copilot_cli %} has two user interfaces: interactive and programmatic.

### Interactive interface

To start an interactive session, enter `copilot`. Within an interactive session, you can have a conversation with {% data variables.product.prodname_copilot_short %}. You can prompt {% data variables.product.prodname_copilot_short %} to perform one or more tasks, and you can give it feedback and steer the direction of the work.

  ![Screenshot of the Welcome message in the interactive interface of {% data variables.product.prodname_copilot_short %}.](/assets/images/help/copilot/copilot-cli-welcome.png)

  The interactive interface has three modes: the default ask/execute mode, **plan mode** for building a structured implementation plan, and **Autopilot mode** for working through a task autonomously.

  Press <kbd>Shift</kbd>+<kbd>Tab</kbd> to cycle between modes. In plan mode, {% data variables.product.prodname_copilot_short %} analyzes your request, asks clarifying questions to understand scope and requirements, and builds a plan before writing any code. This helps you catch misunderstandings before any code is written, and stay in control of complex, multi-step tasks.

### Programmatic interface

You can also pass the CLI a single prompt directly on the command line. The CLI completes the task and then exits.

To use the CLI programmatically, include the `-p` or `--prompt` command-line option in your command. To allow {% data variables.product.prodname_copilot_short %} to modify and execute files you should also use one of the approval options described later in this article—see [Allowing tools to be used without manual approval](#allowing-tools-to-be-used-without-manual-approval) ). For example:

  ```bash copy
  copilot -p "Show me this week's commits and summarize them" --allow-tool='shell(git log)'
  ```

  Alternatively, you can pipe a prompt to `copilot`. Pass command-line options as arguments to `copilot`, not as part of the piped input. For example:

  ```bash copy
  echo "Show me this week's commits and summarize them" \
    | copilot --allow-tool='shell(git log)'
  ```

> [!CAUTION]
> If you use an automatic approval option such as `--allow-all-tools`, {% data variables.product.prodname_copilot_short %} has the same access as you do to files on your computer, and can run any shell commands that you can run, without getting your prior approval. See [Security considerations](#security-considerations), later in this article.

## Running {% data variables.copilot.copilot_cli_short %} commands in a sandbox

To prevent {% data variables.product.prodname_copilot_short %} from modifying files you don't want it to touch, you can force agents to run commands within a local sandboxed environment. Alternatively, you can run an entire CLI session in an isolated environment in the cloud. For more information, see [AUTOTITLE](/copilot/concepts/about-cloud-and-local-sandboxes).

### Local sandboxing

You can enable local sandboxing inside a {% data variables.copilot.copilot_cli_short %} session to restrict {% data variables.product.prodname_copilot_short %}'s access to your filesystem, network, and system capabilities. To enable it, run `/sandbox enable` inside a session.

### Cloud sandboxing

You can start a {% data variables.copilot.copilot_cli_short %} session in a cloud sandbox. The `--cloud` option starts the same kind of cloud sandbox as other {% data variables.product.prodname_copilot_short %} clients, so the session runs in an isolated environment that {% data variables.product.github %} hosts, without using your machine.

Because the session runs in the cloud, you can follow and steer it from any {% data variables.product.prodname_copilot_short %} client. For example, you can start work in {% data variables.copilot.copilot_cli_short %}, steer it from {% data variables.product.prodname_mobile %} while away, then pick it back up in {% data variables.copilot.copilot_cli_short %} or another client. For more information, see [AUTOTITLE](/copilot/concepts/security-governance-and-network-settings/about-cloud-sandboxes).

To start a cloud-backed session, run:

```bash copy
copilot --cloud
```

## Use cases for {% data variables.copilot.copilot_cli %}

The following sections provide examples of tasks you can complete with {% data variables.copilot.copilot_cli %}.

### Local tasks

* From within a project directory you can ask {% data variables.product.prodname_copilot_short %} to make a change to the code in the project. For example:

  `Change the background-color of H1 headings to dark blue`

  {% data variables.product.prodname_copilot_short %} finds the CSS file where H1 headings are defined and changes the color value.

* Ask {% data variables.product.prodname_copilot_short %} to tell you about changes to a file:

  `Show me the last 5 changes made to the CHANGELOG.md file. Who changed the file, when, and give a brief summary of the changes they made`

* Use {% data variables.product.prodname_copilot_short %} to help you improve the code, or documentation, in your project.

  * `Suggest improvements to content.js`

  * `Rewrite the readme in this project to make it more accessible to newcomers`

* Use {% data variables.product.prodname_copilot_short %} to help you perform Git operations.

  * `Commit the changes to this repo`

  * `Revert the last commit, leaving the changes unstaged`

* Ask {% data variables.product.prodname_copilot_short %} to create an application from scratch—for example, as a proof of concept.

  `Use the create-next-app kit and tailwind CSS to create a next.js app. The app should be a dashboard built with data from the GitHub API. It should track this project's build success rate, average build duration, number of failed builds, and automated test pass rate. After creating the app, give me easy to follow instructions on how to build, run, and view the app in my browser.`

* Ask {% data variables.product.prodname_copilot_short %} to explain why a change it made is not working as expected, or tell {% data variables.product.prodname_copilot_short %} to fix a problem with the last change it made. For example:

  `You said: "The application is now running on http://localhost:3002 and is fully functional!" but when I browse to that URL I get "This site can't be reached"`

### Browser use

> [!NOTE]
> {% data reusables.copilot.browser-use-preview-note %}

You can enable browser use to let {% data variables.product.prodname_copilot_short %} interact with websites as part of a task. For more information, see [AUTOTITLE](/copilot/how-tos/copilot-cli/use-copilot-cli/browser-use).

### Computer use

In local sessions on macOS, Windows, and supported Linux desktops, you can enable computer use to let {% data variables.product.prodname_copilot_short %} interact with desktop applications. This capability is useful for workflows in legacy and GUI-only software that do not provide an API, command-line interface, or MCP integration. For more information, see [AUTOTITLE](/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/computer-use).

### Tasks involving {% data variables.product.prodname_dotcom_the_website %}

* Fetch and display details about your work from {% data variables.product.prodname_dotcom_the_website %}.

  * `List my open PRs`

    This lists your open pull requests from any repository on {% data variables.product.github %}. For more specific results, include the repository name in your prompt:

  * `List all open issues assigned to me in OWNER/REPO`

* Ask {% data variables.product.prodname_copilot_short %} to work on an issue:

  `I've been assigned this issue: https://github.com/octo-org/octo-repo/issues/1234. Start working on this for me in a suitably named branch.`

* Ask {% data variables.product.prodname_copilot_short %} to make file changes and raise a pull request on {% data variables.product.prodname_dotcom_the_website %}.

  * `In the root of this repo, add a Node script called user-info.js that outputs information about the user who ran the script. Create a pull request to add this file to the repo on {% data variables.product.github %}.`

  * `Create a PR that updates the README at https://github.com/octo-org/octo-repo, changing the subheading "How to run" to "Example usage"`

  Copilot creates a pull request on {% data variables.product.prodname_dotcom_the_website %}, on your behalf. You are marked as the pull request author.

* Ask {% data variables.product.prodname_copilot_short %} to create an issue for you on {% data variables.product.prodname_dotcom_the_website %}.

  ``Raise an improvement issue in octo-org/octo-repo. In src/someapp/somefile.py the `file = open('data.txt', 'r')` block opens a file but never closes it.``

* Ask {% data variables.product.prodname_copilot_short %} to check the code changes in a pull request.

  `Check the changes made in PR https://github.com/octo-org/octo-repo/pull/57575. Report any serious errors you find in these changes.`

   Copilot responds in the CLI with a summary of any problems it finds.

* Manage pull requests from {% data variables.copilot.copilot_cli %}.

  * `Merge all of the open PRs that I've created in octo-org/octo-repo`

  * `Close PR #11 on octo-org/octo-repo`

* Find specific types of issues.

  `Use the {% data variables.product.github %} MCP server to find good first issues for a new team member to work on from octo-org/octo-repo`

  > [!NOTE]
  > If you know that a specific MCP server can achieve a particular task, then specifying it in your prompt can help {% data variables.product.prodname_copilot_short %} to deliver the results you want.

* Find specific {% data variables.product.prodname_actions %} workflows.

  `List any Actions workflows in this repo that add comments to PRs`

* Create a {% data variables.product.prodname_actions %} workflow.

  `Branch off from main and create a {% data variables.product.prodname_actions %} workflow that will run on pull requests, or can be run manually. The workflow should run eslint to check for problems in the changes made in the PR. If warnings or errors are found these should be shown as messages in the diff view of the PR. I want to prevent code with errors from being merged into main so, if any errors are found, the workflow should cause the PR check to fail. Push the new branch and create a pull request.`

## Steering the conversation

You can interact with {% data variables.product.prodname_copilot_short %} while it's thinking to steer the conversation:

* **Enqueue additional messages**: Send follow-up messages to steer the conversation in a different direction, or queue additional instructions for {% data variables.product.prodname_copilot_short %} to process after it finishes its current response. This makes conversations feel more natural and keeps you in control.
* **Inline feedback on rejection**: When you reject a tool permission request, you can give {% data variables.product.prodname_copilot_short %} inline feedback about the rejection so it can adapt its approach without stopping entirely. This makes the conversation flow more naturally when you want to guide {% data variables.product.prodname_copilot_short %} away from certain actions.

## Automatic context management

{% data variables.copilot.copilot_cli %} automatically manages your conversation context:

* **Auto-compaction**: As your conversation approaches the model's context limit, {% data variables.product.prodname_copilot_short %} can automatically compress your history in the background. This lets you continue longer sessions.
* **Manual control**: Use `/compact` to manually compress context anytime. Press <kbd>Esc</kbd> to cancel if you change your mind.
* **Visualize usage**: The `/context` command shows a detailed token usage breakdown so you can understand how your context window is being used.

## Customizing {% data variables.copilot.copilot_cli %}

You can customize {% data variables.copilot.copilot_cli %} in a number of ways:

* **Custom instructions**: Custom instructions allow you to give {% data variables.product.prodname_copilot_short %} additional context on your project and how to build, test and validate its changes. All custom instruction files now combine instead of using priority-based fallbacks. For more information, see [AUTOTITLE](/copilot/how-tos/copilot-cli/customize-copilot/add-custom-instructions).
* **Model Context Protocol (MCP) servers**: MCP servers allow you to give {% data variables.product.prodname_copilot_short %} access to different data sources and tools. For more information, see [AUTOTITLE](/copilot/how-tos/copilot-cli/use-copilot-cli/overview#add-an-mcp-server).
* **{% data variables.copilot.custom_agents_caps_short %}**: {% data variables.copilot.custom_agents_caps_short %} allow you to create different specialized versions of {% data variables.product.prodname_copilot_short %} for different tasks. For example, you could customize {% data variables.product.prodname_copilot_short %} to be an expert frontend engineer following your team's guidelines. {% data variables.copilot.copilot_cli %} includes specialized {% data variables.copilot.custom_agents_short %} that it automatically delegates common tasks to. For more information, see [AUTOTITLE](/copilot/how-tos/copilot-cli/use-copilot-cli/overview#use-custom-agents).
* **Hooks**: Hooks allow you to execute custom shell commands at key points during agent execution, enabling you to add validation, logging, security scanning, or workflow automation. See [AUTOTITLE](/copilot/concepts/agents/hooks).
* **Skills**: Skills allow you to enhance the ability of {% data variables.product.prodname_copilot_short %} to perform specialized tasks with instructions, scripts, and resources. For more information, see [AUTOTITLE](/copilot/concepts/agents/about-agent-skills).
* **{% data variables.copilot.copilot_memory %}**: {% data variables.copilot.copilot_memory %} allows {% data variables.product.prodname_copilot_short %} to build a persistent understanding of your repository by storing "memories", which are pieces of information about coding conventions, patterns, and preferences that {% data variables.product.prodname_copilot_short %} deduces as it works. This reduces the need to repeatedly explain context in your prompts and makes future sessions more productive. {% data variables.copilot.copilot_cli_short %} stores both repository-level facts and your personal preferences. In interactive sessions, depending on your permission settings, {% data variables.product.prodname_copilot_short %} asks you to approve storing a new memory. For more information, see [AUTOTITLE](/copilot/concepts/prompting-and-context/copilot-memory) and [AUTOTITLE](/copilot/how-tos/use-copilot-agents/copilot-memory/create-memories).

## Security considerations

When you use {% data variables.copilot.copilot_cli_short %}, {% data variables.product.prodname_copilot_short %} can perform tasks on your behalf, such as executing or modifying files, or running shell commands.

You should therefore always keep security considerations in mind when using {% data variables.copilot.copilot_cli_short %}, just as you would when working directly with files yourself, or running commands directly in your terminal. You should always review suggested commands carefully when {% data variables.copilot.copilot_cli_short %} requests your approval.

### Content exclusion

For {% data variables.copilot.copilot_business_short %} and {% data variables.copilot.copilot_enterprise_short %} users, {% data variables.copilot.copilot_cli_short %} respects content exclusion policies configured at the enterprise, organization, and repository levels. Excluded files are not used as context. For more information, see [AUTOTITLE](/copilot/concepts/context/content-exclusion).

### Trusted directories

Trusting a directory lets {% data variables.copilot.copilot_cli_short %} load project configuration, such as project MCP server settings. Folder trust is separate from path permissions and sandboxing.

You should only launch {% data variables.copilot.copilot_cli_short %} from directories that you trust. You should not use {% data variables.copilot.copilot_cli_short %} in directories that may contain executable files you can't be sure you trust. Similarly, if you launch the CLI from a directory that contains sensitive or confidential data, or files that you don't want to be changed, you could inadvertently expose those files to risk. Typically, you should not launch {% data variables.copilot.copilot_cli_short %} from your home directory.

Path-permission checks for shell commands are heuristic, so {% data variables.product.company_short %} does not guarantee that files outside allowed paths are protected. See [Risk mitigation](#risk-mitigation).

When you start an interactive {% data variables.copilot.copilot_cli %} session in a directory that isn't already trusted, you'll be asked to confirm that you trust the files in, and below, that directory. See [AUTOTITLE](/copilot/how-tos/copilot-cli/set-up-copilot-cli/configure-copilot-cli#setting-trusted-directories).

### Allowed tools

In manual approval mode, {% data variables.product.prodname_copilot_short %} asks for your approval when a tool request isn't already allowed. This can include tools that modify or execute files—{% data reusables.cli.tools-needing-approval %}.

Typically, you can choose from three options:

```text
1. Yes
2. Yes, and approve TOOL for the rest of the running session
3. No, and tell Copilot what to do differently (Esc)
```

**Option 1** allows {% data variables.product.prodname_copilot_short %} to run this particular command, this time only. The next time it needs to use this tool, it will ask you again.

**Option 2** allows {% data variables.product.prodname_copilot_short %} to use this tool again, without asking you for permission, for the duration of the session. The CLI restores these approvals when you resume the session, so it won't ask again for requests covered by them. It will ask for your approval again in new sessions. Directory approvals and approvals granted automatically by the safety review or a policy aren't restored when you resume a session. If you choose this option, you are allowing {% data variables.product.prodname_copilot_short %} to use this tool in any way it thinks is appropriate. For example, if {% data variables.product.prodname_copilot_short %} asks you to allow it to run the command `rm ./this-file.txt`, and you choose option 2, then {% data variables.product.prodname_copilot_short %} can run any `rm` command (for example, `rm -rf ./*`) during the current run of this session, without asking for your approval.

**Option 3** cancels the proposed command and allows you to tell {% data variables.product.prodname_copilot_short %} to try a different approach.

#### Allowing tools to be used without manual approval

There are three command-line options that you can use, in either interactive or programmatic sessions, to determine tools that {% data variables.product.prodname_copilot_short %} can use without asking for your approval:

* **`--allow-all-tools`**

  Allows {% data variables.product.prodname_copilot_short %} to use any tool without asking for your approval.

  For example, you can use this option with a programmatic invocation of the CLI to allow {% data variables.product.prodname_copilot_short %} to run any command. For example:

  ```shell
  copilot -p "Revert the last commit" --allow-all-tools
  ```

* **`--deny-tool`**

  Prevents {% data variables.product.prodname_copilot_short %} from using a specific tool.

  This option takes precedence over the `--allow-all-tools` and `--allow-tool` options.

* **`--allow-tool`**

  Allows {% data variables.product.prodname_copilot_short %} to use a specific tool without asking for your approval.

#### Using the approval options

The `--deny-tool` and `--allow-tool` options require one of the following arguments:

* `'shell(COMMAND)'`

  For example, `copilot --deny-tool='shell(rm)'` prevents {% data variables.product.prodname_copilot_short %} from using any `rm` command.

  For `git` and `gh` commands, you can specify a particular first-level subcommand to allow or deny. For example:

  ```shell
  copilot --deny-tool='shell(git push)'
  ```

  The tool specification is optional. For example, `copilot --allow-tool='shell'` allows {% data variables.product.prodname_copilot_short %} to use any shell command without individual approval.

* `'write'`

  This argument allows or denies tools—other than shell commands—permission to modify files.

  For example, `copilot --allow-tool='write'` allows {% data variables.product.prodname_copilot_short %} to edit files without your individual approval.

* `'MCP_SERVER_NAME'`

  This argument allows or denies tools from the specified MCP server, where `MCP_SERVER_NAME` is the name of an MCP server that you have configured. Tools from the server are specified in parentheses, using the tool name that is registered with the MCP server. Using the server name without specifying a tool allows or denies all tools from that server.

  For example, `copilot --deny-tool='My-MCP-Server(tool_name)'` prevents {% data variables.product.prodname_copilot_short %} from using the tool called `tool_name` from the MCP server called `My-MCP-Server`.

  You can find an MCP server's name by entering `/mcp` in the CLI's interactive interface, then selecting the server from the list that's displayed.

#### Combining approval options

You can use a combination of approval options to determine exactly which tools {% data variables.product.prodname_copilot_short %} can use without asking for your approval.

For example, to prevent {% data variables.product.prodname_copilot_short %} from using the `rm` and `git push` commands, but automatically allow all other tools, use:

```shell
copilot --allow-all-tools --deny-tool='shell(rm)' --deny-tool='shell(git push)'
```

To prevent {% data variables.product.prodname_copilot_short %} from using the tool `tool_name` from the MCP server named `My-MCP-Server`, but allow all other tools from that server to be used without individual approval, use:

```shell
copilot --allow-tool='My-MCP-Server' --deny-tool='My-MCP-Server(tool_name)'
```

#### Security implications of automatic tool approval

It's important to be aware of the security implications of using the approval command-line options. These options allow {% data variables.product.prodname_copilot_short %} to execute commands needed to complete your request, without giving you the opportunity to review and approve those commands before they are run. While this streamlines workflows, and allows headless operation of the CLI, it increases the risk of unintended actions being taken that might result in data loss or corruption, or other security issues.

You can control which tools {% data variables.copilot.copilot_cli_short %} can use by responding to approval prompts when {% data variables.product.prodname_copilot_short %} attempts to use a tool, by specifying permissions with command-line flags, or (in an interactive session) by using slash commands, such as `/permissions allow-all` and `/yolo`. See [AUTOTITLE](/copilot/how-tos/copilot-cli/set-up-copilot-cli/configure-copilot-cli#setting-allowed-tools).

To reduce how often you're prompted for an approval decision, without granting blanket permissions, you can use {% data variables.copilot.assisted_permissions %} by entering the `/permissions assisted` slash command in an interactive session. A large language model assesses eligible permission requests and automatically approves those it judges to be safe. Existing permissions and enterprise rules still apply, and requests that still need your approval are put to you. For more information, see [AUTOTITLE](/copilot/concepts/customizations/allowing-safe-commands).

### Risk mitigation

You can mitigate the risks associated with using the automatic approval options by running {% data variables.copilot.copilot_cli_short %} in a sandboxed environment. {% data variables.product.github %} provides first-party sandboxing for this, with local sandboxing to restrict access on your machine and cloud sandboxing for fully isolated execution. For more information, see [AUTOTITLE](/copilot/concepts/security-governance-and-network-settings/about-cloud-and-local-sandboxes) and [AUTOTITLE](/copilot/concepts/security-governance-and-network-settings/about-cloud-sandboxes).

Alternatively, you can run {% data variables.copilot.copilot_cli_short %} in a virtual machine, container, or dedicated system with tightly controlled permissions and network access.

### Known MCP server policy limitations

{% data variables.copilot.copilot_cli_short %} can't currently support the following organization-level MCP server policies:

* **MCP servers in {% data variables.product.prodname_copilot_short %}**, which controls whether MCP servers can be used at all by {% data variables.product.prodname_copilot_short %}.
* **MCP Registry URL**, which controls which MCP registry {% data variables.product.prodname_copilot_short %} will allow MCP servers to be used from.

For more information about these policies, see [AUTOTITLE](/copilot/concepts/enterprise/mcp-management#mcp-allowlists).

## Model usage

You can change the model used by {% data variables.copilot.copilot_cli %} by using the `/model` slash command or the `--model` command-line option. Enter this command, then select a model from the list.

Each time you interact with {% data variables.product.prodname_copilot_short %} in {% data variables.copilot.copilot_cli_short %}'s interactive interface, or use {% data variables.copilot.copilot_cli_short %} programmatically, {% data variables.product.prodname_ai_credits_short %} are consumed based on the number of tokens processed. The amount consumed per interaction varies depending on the model used. See [AUTOTITLE](/copilot/reference/copilot-billing/models-and-pricing).

### Models with extended capabilities

The latest models support a 1 million token context window, so you can work across larger codebases, longer documents, and complex multi-file projects without losing context. After you select a supported model, you will be prompted to choose between the default context size or an extended (1 million token) context.

In addition, these models also support configurable reasoning levels, which control the depth of the model's reasoning process before it generates a response.

Choosing a larger context window or higher reasoning will impact {% data variables.product.prodname_ai_credits_short %} consumption; more tokens will be consumed, so more credits will be used. For this reason, we recommend that you use the regular context window and regular reasoning by default, selecting the larger context window and higher reasoning for more complex tasks only.

For a list of models that support these capabilities, see [Models with extended capabilities](/copilot/reference/ai-models/supported-models#models-with-extended-capabilities).

### Using your own model provider

You can configure {% data variables.copilot.copilot_cli_short %} to use your own model provider instead of {% data variables.product.github %}-hosted models. This lets you connect to an OpenAI-compatible endpoint, Azure OpenAI, or Anthropic, including locally running models such as Ollama. You configure your model provider using environment variables.

| Environment variable | Description |
|---|---|
| `COPILOT_PROVIDER_BASE_URL` | The base URL of your model provider's API endpoint. |
| `COPILOT_PROVIDER_TYPE` | The provider type: `openai` (default), `azure`, or `anthropic`. The `openai` type works with any OpenAI-compatible endpoint, including Ollama and vLLM. |
| `COPILOT_PROVIDER_API_KEY` | Your API key for authenticating with the provider. Not required for providers that don't use authentication, such as a local Ollama instance. |
| `COPILOT_MODEL` | The model to use (required when using a custom provider). You can also set this with the `--model` command-line option. |

Models used with {% data variables.copilot.copilot_cli_short %} must support **tool calling** (function calling) and **streaming**. If the model does not support these capabilities, {% data variables.copilot.copilot_cli_short %} will return an error. For best results, the model should have a context window of at least 128k tokens.

For details on how to configure your model provider, run `copilot help providers` in your terminal.

### Using Microsoft 365 Copilot models

> [!NOTE]
> Using Microsoft 365 Copilot models with {% data variables.copilot.copilot_cli_short %} is in {% data variables.release-phases.public_preview %} and subject to change.

You can configure {% data variables.copilot.copilot_cli_short %} to use models available through your Microsoft 365 Copilot license. To access these models, your administrator must enable Microsoft 365 access for {% data variables.copilot.copilot_cli_short %}, and you must sign in with Microsoft Entra ID. See [AUTOTITLE](/copilot/how-tos/copilot-cli/set-up-copilot-cli/authenticate-copilot-cli#authenticating-with-microsoft-entra).

When you select one of these models, prompts and context submitted for AI inference are sent to Microsoft 365 Copilot services instead of {% data variables.product.github %}, and usage is applied to your Microsoft 365 Copilot license. Your organization's Microsoft 365 Copilot policies and governance controls apply, and your use of those services is governed by your organization's applicable Microsoft agreements, including the Microsoft Product Terms and Data Protection Addendum.

{% data variables.copilot.copilot_cli_short %} runs locally on your device. Commands and file operations execute locally, and conversation history and generated files may also be stored on your device. Microsoft 365 service-side retention, legal hold, and eDiscovery policies don't apply to these local copies.

{% data variables.copilot.copilot_cli_short %} keeps Microsoft 365 Copilot and {% data variables.product.prodname_copilot %} inference sessions separate, even when you have access to both services. Each session uses only one inference service at a time. If you switch from Microsoft 365 Copilot to {% data variables.product.prodname_copilot %}, {% data variables.copilot.copilot_cli_short %} starts a new session instead of continuing the Microsoft 365 conversation with a {% data variables.product.prodname_copilot %} model. As a result, the existing Microsoft 365 conversation context isn't carried into {% data variables.product.prodname_copilot %} inference through the switch.

Session separation applies to AI inference context. It doesn't isolate your device or prevent connected tools and commands from accessing files or communicating with other services. Those activities are separate from the inference session and remain subject to the permissions and controls that apply to the device, tool, and destination service.

When you sign in to {% data variables.copilot.copilot_cli_short %} with your Microsoft 365 Copilot account, you also gain access to the [Work IQ MCP server](https://learn.microsoft.com/microsoft-365/copilot/extensibility/work-iq/mcp/overview), which allows Copilot to use your Microsoft 365 work data as context. Your Work IQ usage will be attributed to the Microsoft Copilot **Code** spending policy for [usage-based billing](https://learn.microsoft.com/microsoft-365/copilot/usage-based-billing-overview-copilot-credits).

## Use {% data variables.copilot.copilot_cli_short %} via ACP

ACP (the Agent Client Protocol) is an open standard for interacting with AI agents. It allows you to use {% data variables.copilot.copilot_cli_short %} as an agent in any third-party tools, IDEs, or automation systems that support this protocol.

For more information, see [AUTOTITLE](/copilot/reference/copilot-cli-reference/acp-server).

{% data reusables.cli.feedback %}

## Further reading

* [AUTOTITLE](/copilot/how-tos/copilot-cli/set-up-copilot-cli/install-copilot-cli)
* [AUTOTITLE](/copilot/how-tos/copilot-cli/use-copilot-cli/overview)
* [AUTOTITLE](/enterprise-cloud@latest/copilot/responsible-use/agents)
