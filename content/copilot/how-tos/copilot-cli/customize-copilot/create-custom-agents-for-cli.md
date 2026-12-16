---
title: Creating and using custom agents for {% data variables.copilot.copilot_cli %}
shortTitle: Create custom agents
allowTitleToDifferFromFilename: true
intro: 'Create specialized agents with tailored expertise for specific development tasks.'
versions:
  feature: copilot
category:
  - Configure Copilot # Copilot discovery page
  - Author and optimize with Copilot # Copilot discovery page
  - Configure Copilot CLI # Copilot CLI bespoke page
contentType: how-tos
docsTeamMetrics:
  - copilot-cli
---

## Introduction

{% data variables.copilot.custom_agents_caps_short %} allow you to tailor {% data variables.product.prodname_copilot_short %}'s expertise for specific tasks.

When you prompt {% data variables.product.prodname_copilot_short %} to carry out a task it may choose to use one of your {% data variables.copilot.custom_agents_short %}, if {% data variables.product.prodname_copilot_short %} determines that the agent's expertise is a good fit for the task.

When the main agent delegates work to a {% data variables.copilot.copilot_custom_agent_short %}, that work is carried out by a subagent with its own context window. This lets the specialist focus on its assigned task without cluttering the main agent's context. You can also select a {% data variables.copilot.copilot_custom_agent_short %} for the session directly.

For more information, see [AUTOTITLE](/copilot/concepts/customizations/custom-agents).

## Creating a {% data variables.copilot.copilot_custom_agent_short %}

Each {% data variables.copilot.copilot_custom_agent_short %} is defined by a Markdown file with an `.agent.md` or `.md` extension. If you write the file yourself, include a `description` in the YAML frontmatter. You can also create the file from within the CLI, as described in the following steps.

1. In interactive mode, enter `/agent`.
1. Press <kbd>N</kbd> to create a new agent.
1. Choose between the options to create the {% data variables.copilot.copilot_custom_agent_short %} in the repository or in your home directory:

   * **Project** (`.github/agents/`)
   * **User** (`~/.copilot/agents/`)

   > [!NOTE]
   > If personal and repository {% data variables.copilot.custom_agents_short %} have the same ID, the personal agent is used. For an agent at the root of an `agents` directory, the ID is the file name without the `.agent.md` or `.md` extension. The optional `name` field does not affect deduplication. Agents with the same `name` but different IDs both load, but if an `--agent` value matches more than one ID or `name`, the CLI uses the highest-priority match.

1. Choose whether to get {% data variables.product.prodname_copilot_short %} to create the {% data variables.copilot.copilot_custom_agent_short %} file, or create it yourself.

   **Option 1: Use {% data variables.product.prodname_copilot_short %}**

   Enter details of the agent you want to create. Describe the agent's expertise and when the agent should be used. {% data variables.product.prodname_copilot_short %} will take the description you enter and use it to write an agent profile for you.

   For example, you could enter:

   ```text
   I am a security expert. I check code files thoroughly for potential security issues. Use me whenever a security review/check/audit is requested for one or more code files, or when the word "seccheck" is used in a prompt in reference to code files.

   I will identify potential problems, such as code that:

   - Exposes secrets or credentials
   - Allows cross-site scripting
   - Allows SQL injection
   - Contains vulnerable dependencies
   - Allows authentication to be bypassed

   If any problems are identified, create a single GitHub issue in this repository on GitHub.com with details of problems, giving full details of each issue, including, but not limited to, risk level and recommended fix.
   ```

   After {% data variables.product.prodname_copilot_short %} finishes generating the initial agent profile it displays the following options:

   * Continue
   * Review content
   * Try again
   * Quit

   If you choose to review the content, a preview of the agent file is opened in your default application. Changes to the preview are not applied to the agent file. To make changes, edit the agent file after you create it.

   To complete the creation process, choose **Continue**.

   **Option 2: Create the agent profile manually**

   When you choose to create the agent file yourself, you'll be guided through a series of prompts to fill in the necessary information to create the agent profile.

   1. Enter a name for the agent. The name you enter is the name that's displayed when you list the available agents. A version of this will be used as the name of the agent file—for example, if you enter "Security expert", the agent file will be named `security-expert.agent.md`.

      > [!TIP]
      > For ease of use when using a {% data variables.copilot.copilot_custom_agent_short %} programmatically, it's recommended that you choose a name consisting only of lowercase letters and hyphens.

   1. Enter a description that states what expertise this agent has and when it should be used.
   1. Enter instructions for how the agent should behave, including any specific guidelines, actions it should take or constraints it should follow.

1. Choose which tools your {% data variables.copilot.copilot_custom_agent_short %} should have access to.

   By default, {% data variables.copilot.custom_agents_short %} have access to all available tools. If you restrict an agent's access, a `tools` specification is added to the agent file. The CLI can still add default tools to a restricted list. For delegated subagents, add `strict-tools-list: true` to the agent's frontmatter to omit those defaults. This setting does not suppress default tools when you select the agent for the main session. When an agent runs as a subagent, it cannot use the `ask_user` tool, even if you selected it.

1. Reopen `/agent` to load your new {% data variables.copilot.copilot_custom_agent_short %}.

## Using a {% data variables.copilot.copilot_custom_agent_short %}

{% data variables.copilot.custom_agents_caps_short %} can be used in the following ways:

* **Slash command**

  Enter `/agent` in interactive mode and choose from the list of available {% data variables.copilot.custom_agents_short %}. Then enter a prompt that will be passed to the selected agent.

  > [!NOTE]
  > The CLI's default agents are not included in this list. For more information about the default agents, see [AUTOTITLE](/copilot/concepts/customizations/custom-agents#built-in-agents).

* **Explicit instruction**

  Tell {% data variables.product.prodname_copilot_short %} to use a specific agent. For example:

  ```copilot
  Use the security-auditor agent on all files in the /src/app directory
  ```

* **By inference**

  Use a prompt that's likely to trigger the use of a particular agent based on the description in the agent file. For example:

  ```copilot
  Check all TypeScript files in or under the src directory for potential security problems
  ```

  or (where "seccheck" is defined as a trigger word in the agent profile):

  ```copilot
  seccheck /src/app/validator.go
  ```

  {% data variables.product.prodname_copilot_short %} will typically infer and use the agent you want.

* **Programmatically**

  Specify the {% data variables.copilot.copilot_custom_agent_short %} you want to use with the command-line option. For example:

  ```shell
  copilot --agent security-auditor --prompt "Check /src/app/validator.go"
  ```

  In this example, `security-auditor` is the ID of the {% data variables.copilot.copilot_custom_agent_short %}. The ID is derived from the file name, without the `.md` or `.agent.md` extension. In this case, the path to the file is either `agents/security-auditor.md` or `agents/security-auditor.agent.md`. If the file is in a subdirectory of `agents`, the subdirectory name is included in the ID, with the directory separator replaced with `--`. So an agent file at `agents/security/security-auditor.agent.md` would have the ID `security--security-auditor`. Alternatively, you can use the value of the `name` field instead of the ID, enclosing it in quotes. For example, `--agent "Security Auditor"`.

## Delegating focused tasks to a specific model

You can configure a {% data variables.copilot.copilot_custom_agent_short %} to use a specific model.

This can be particularly useful when you want to delegate small, well-defined tasks to a {% data variables.copilot.copilot_custom_agent_short %} that uses a locally hosted model, while using a cloud-based model for your main session. This approach allows you, for example, to delegate a single-file change or a focused test fix to a {% data variables.copilot.copilot_custom_agent_short %} that uses a local model, then have the main agent review the result.

First, add a locally hosted model to the CLI. See [AUTOTITLE](/copilot/how-tos/copilot-cli/customize-copilot/add-llm-models).

1. Create `~/.copilot/agents/local-coder.agent.md` with the following content:

   ```markdown
   ---
   name: local-coder
   description: >
     Use for small, well-defined coding tasks, such as a
     single-file change or a focused test fix.
   model: LOCAL-PROVIDER/LOCAL-MODEL
   model-policy: required
   tools: ["read", "grep", "glob", "edit", "execute"]
   strict-tools-list: true
   include-custom-instructions: true
   ---

   Complete only the requested task. Inspect the relevant
   code, make the smallest correct change, and run focused
   checks. Report what changed and any remaining issues.
   ```

1. Replace `LOCAL-PROVIDER/LOCAL-MODEL` with your local model's provider-qualified ID, not its display name. For a model in `providers.json`, combine the model entry's `provider` and `id` values, separated by a forward slash. For example, `"provider": "local"` and `"id": "qwen3:8b"` gives you `local/qwen3:8b`.

   `model-policy: required` requires the configured model rather than treating it as a preference.

   `strict-tools-list: true` limits the agent to the listed tool groups without adding the usual default tools.

   `include-custom-instructions: true` keeps your repository's instructions in effect for the subagent.

1. In a session using a cloud model, open `/agent` to load the agent, then close the picker without selecting it. Explicitly delegate a bounded task:

   ```copilot
   Use the local-coder agent to add an empty-input test for
   parseConfig in src/config.test.ts. Do not change other
   files. Then review the result in the main session.
   ```

   The local model runs the delegated task, but the main agent still receives the result. This does not make the whole session local or offline.

## Applying your repository's custom instructions to a {% data variables.copilot.copilot_custom_agent_short %}

Custom instruction files—such as `.github/copilot-instructions.md`, `AGENTS.md`, and `CLAUDE.md`—tell {% data variables.product.prodname_copilot_short %} how to work in your repository. For more information, see [AUTOTITLE](/copilot/how-tos/copilot-on-github/customize-copilot/add-custom-instructions/add-repository-instructions).

When {% data variables.product.prodname_copilot_short %} runs your {% data variables.copilot.copilot_custom_agent_short %} as a subagent—to handle part of a larger task—the subagent does not follow your repository's custom instructions by default. This keeps the subagent focused on the specific task it was given.

If you want a subagent to follow your repository's conventions—for example, an agent that reviews or edits code—add `include-custom-instructions: true` to the agent file's frontmatter:

```text
---
name: RepoAwareReviewer
description: Reviews a change against this repository's conventions
tools: ["*"]
include-custom-instructions: true
---

Review the change and flag anything that violates the repository's conventions.
```

> [!NOTE]
> This setting only affects the agent when it runs as a subagent. A {% data variables.copilot.copilot_custom_agent_short %} that you select yourself—with `--agent` or `/agent`—follows your repository's custom instructions by default, unless you use `--no-custom-instructions`. In that case, no agent receives repository custom instructions.

For more information, including how this setting interacts with the `--no-custom-instructions` option, see [AUTOTITLE](/copilot/reference/copilot-cli-reference/cli-command-reference#repository-custom-instructions-for-subagents).

## Further reading

* [AUTOTITLE](/copilot/concepts/customizations/comparing-customizations)
* [AUTOTITLE](/copilot/reference/custom-agents-configuration)
* [AUTOTITLE](/copilot/reference/copilot-cli-reference/cli-command-reference#custom-agents-reference)
* [AUTOTITLE](/copilot/tutorials/customization-library/custom-agents)—a curated collection of examples
