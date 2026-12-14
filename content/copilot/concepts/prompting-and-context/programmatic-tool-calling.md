---
title: '{% data variables.copilot.copilot_ptc_caps %} for {% data variables.product.prodname_copilot %}'
shortTitle: '{% data variables.copilot.copilot_ptc_caps %}'
allowTitleToDifferFromFilename: true
intro: '{% data variables.product.prodname_copilot_short %} can run a one-off program that makes a series of tool calls, so multi-step tasks need fewer trips to the AI model.'
product: 'Available for all paid {% data variables.product.prodname_copilot_short %} plans.<br><a href="https://github.com/features/copilot/plans?ref_product=copilot&ref_type=purchase&ref_style=button" target="_blank" class="btn btn-primary mt-3 mr-3 no-underline"><span>Sign up for {% data variables.product.prodname_copilot_short %}</span> {% octicon "link-external" height:16 %}</a>'
versions:
  feature: copilot
contentType: concepts
category:
  - Learn about Copilot # Copilot discovery page
  - Learn about Copilot CLI # Copilot CLI bespoke page
docsTeamMetrics:
  - copilot-cli
---

> [!NOTE]
> {% data reusables.public-preview.public-preview %}

## Introduction

{% data variables.product.prodname_copilot_short %} completes many tasks by using tools. For example, it uses tools to read files, run commands, and search your code. {% data variables.product.prodname_copilot_short %} may also use tools provided by MCP servers.

The choice of tools is made by the AI model, based on the task you provide and the available tools. Without {% data variables.copilot.copilot_ptc %}, the model will sometimes tell {% data variables.product.prodname_copilot_short %} to run just one tool and return its results. It then examines those results before it decides what to do next. It may then tell {% data variables.product.prodname_copilot_short %} to run another tool, and so on.

With {% data variables.copilot.copilot_ptc %}, the model can instead write a short program for {% data variables.product.prodname_copilot_short %} to run. The program makes a series of tool calls and processes the outcome of those calls. {% data variables.product.prodname_copilot_short %} then returns the program output to the model. This means that {% data variables.product.prodname_copilot_short %} then doesn't have to go back to the model after every tool call. This can make multi-step tasks faster, and keep unneeded information out of the conversation.

## Supported {% data variables.product.prodname_copilot_short %} surfaces

{% data variables.copilot.copilot_ptc_caps %} is available in:

* The {% data variables.copilot.github_copilot_app %}
* {% data variables.copilot.copilot_cli %}—in interactive sessions and in the terminal (with `-p`)
* {% data variables.product.prodname_copilot_short %} within {% data variables.product.prodname_vscode %}
* Apps built with the {% data variables.copilot.copilot_sdk %}

## How {% data variables.copilot.copilot_ptc %} works

When {% data variables.copilot.copilot_ptc %} is turned on and the model decides to use a program, this is what happens:

1. You give {% data variables.product.prodname_copilot_short %} a task. {% data variables.product.prodname_copilot_short %} sends your prompt to the model, along with context information and a list of available tools. One of these tools is `run_program`. The data sent to the model includes information about this tool.
1. The model assesses the task, and the other input data, and can choose to write a short JavaScript program, which it then asks {% data variables.product.prodname_copilot_short %} to run.
1. {% data variables.product.prodname_copilot_short %} uses `run_program` to run the program in a restricted JavaScript environment.
1. The program calls tools to perform the task. It can pass the result of one call to the next call, and filter, sort, count, or combine the results. Each tool call goes through the same checks as it would if the model had asked for it directly.
1. {% data variables.product.prodname_copilot_short %} sends the program output back to the model, which uses it to write a response.

The model decides when a program is worthwhile. You don't need to ask for one, and {% data variables.product.prodname_copilot_short %} may still make tool calls directly. In {% data variables.copilot.copilot_cli_short %}, the conversation timeline shows each tool call that a program makes, listed under the program's entry.

## Benefits and common use cases

When the model uses programs well, {% data variables.copilot.copilot_ptc %} can:

* **Speed up multi-step tasks**: Fewer round trips to the model means less waiting.
* **Reduce {% data variables.product.prodname_ai_credit_singular %} usage**: Fewer round trips, and less information sent to the model, can reduce the {% data variables.product.prodname_ai_credits_short %} that a task uses. For more information about {% data variables.product.prodname_ai_credits %}, see [AUTOTITLE](/copilot/concepts/billing-and-usage).
* **Leave more room in the context window**: The results of a program's tool calls stay out of the conversation. Only the program's result is added.
* **Handle large results**: A program can work through a large tool result and return only the part that matters.
* **Handle data precisely**: Counting, sorting, and filtering are done by code, rather than by the model reading through the results.

There are also some costs:

* When {% data variables.copilot.copilot_ptc %} is enabled, the `run_program` tool is included in every request to the model, whether it is used or not. This adds a small overhead to every request in terms of context window usage and the number of tokens processed by the model.
* If the model writes a program that doesn't help, the program adds a little extra cost.
* If a program fails, the model will need at least one extra round trip to complete the task.

{% data variables.copilot.copilot_ptc_caps %} works best for tasks that involve many tool calls that relate to each other in a predictable way. For example:

* **Repeating a call for many items**, such as calling an MCP tool for each record in a data source.
* **Chaining calls**, where the output of one tool is the input to the next.
* **Paging through results**, such as collecting several pages of issues and keeping only those that match.
* **Combining facts from several sources** into one short answer.
* **Counting or grouping records** to answer a focused question.

Prompts like these describe tasks that can benefit from a program:

```copilot copy
Check every Markdown file in this repository for links to local files that don't exist, and list the broken links.
```

```copilot copy
List the open issues labeled "bug" in this repository, and for each one, tell me who commented most recently.
```

### Getting the most out of {% data variables.copilot.copilot_ptc %}

{% data variables.copilot.copilot_ptc_caps %} is a good fit for predictable, repetitive, or chained work over a limited set of items, when you want a short, specific answer. It's a poor fit for:

* A quick lookup that needs only one or two tool calls
* Open-ended exploration, where there's no clear set of items or stopping point
* Tasks where you need every line or record, not a summary
* Sensitive or irreversible actions that you want to approve one step at a time

To get the best results:

* Let {% data variables.product.prodname_copilot_short %} decide when to use a program. If you know that a task suits a program, you can ask for one. For example, start your prompt with "Use a program to."
* If you need complete details, ask for them. A program's result is often a summary.
* Ask {% data variables.product.prodname_copilot_short %} to make sensitive changes as separate, direct steps.
* Read the code in the **Run program** prompt before you approve it.
* If a program keeps failing, ask {% data variables.product.prodname_copilot_short %} to work step by step instead.
* If your work rarely benefits from programs, consider turning {% data variables.copilot.copilot_ptc %} off, because it adds a small cost to every request.

## Enabling {% data variables.copilot.copilot_ptc %}

{% data variables.copilot.copilot_ptc_caps %} is off by default. Turn it on as follows.

### Enabling for the {% data variables.copilot.github_copilot_app %}

1. Open the app settings.
1. In the search box, top left, type `programmatic` and click **{% data variables.copilot.copilot_ptc_caps %}**.
1. Toggle the switch to turn on {% data variables.copilot.copilot_ptc %}.

After turning it on, {% data variables.copilot.copilot_ptc %} will be used in new or resumed sessions.

### Enabling for {% data variables.copilot.copilot_cli_short %}

In an interactive session, enter:

```copilot copy
/settings programmaticToolCalling on
```

Alternatively, add `"programmaticToolCalling": true` to your {% data variables.product.prodname_copilot_short %} user settings file (typically `~/.copilot/settings.json`).

The change takes effect only after {% data variables.copilot.copilot_cli_short %} restarts. If {% data variables.copilot.copilot_cli_short %} does not automatically restart, enter `/restart` to restart it manually.

To check the current setting, enter:

```copilot copy
/settings show programmaticToolCalling
```

To turn off {% data variables.copilot.copilot_ptc %}, enter:

```copilot copy
/settings programmaticToolCalling off
```

> [!NOTE]
> If you use `--available-tools` to limit the tools that {% data variables.product.prodname_copilot_short %} can use, include `run_program` in the list. Otherwise, {% data variables.copilot.copilot_ptc %} will not be available. For more information about `--available-tools`, see [AUTOTITLE](/copilot/how-tos/copilot-cli/use-copilot-cli/allowing-tools#restricting-the-choice-of-tools-available-to-the-ai-model).

### Enabling for {% data variables.product.prodname_copilot_short %} within {% data variables.product.prodname_vscode %}

1. Open the Settings editor by pressing <kbd>Ctrl</kbd>+<kbd>,</kbd> (Linux/Windows) / <kbd>Command</kbd>+<kbd>,</kbd> (Mac).
1. Search for "programmatic" in the search bar.
1. Check the box for **Chat > {% data variables.product.prodname_copilot_short %} > Programmatic Tool Calling: Enabled**.

### Enabling for apps built with the {% data variables.copilot.copilot_sdk %}

Apps built with the {% data variables.copilot.copilot_sdk_short %} can turn on {% data variables.copilot.copilot_ptc %} for a session by setting the `tools.programmaticToolCalling.enabled` session option to `true`.

## How tool use changes with {% data variables.copilot.copilot_ptc %}

Each time {% data variables.product.prodname_copilot_short %} sends information to the AI model and gets a reply, that's one round trip. Each round trip takes time and consumes {% data variables.product.prodname_ai_credits_short %}, and each time the model receives input it has to process the conversation again.

Without a program, the model can ask for several tool calls in one round trip, as long as the calls don't depend on each other. For example, it can ask to read three unrelated files at once. But when a tool call needs a value from an earlier call's result, the model has to see that result first. So each step in a chain of dependent calls takes its own round trip.

Using a program can result in fewer round trips, and is most effective in the following situations:

* **A tool call needs a value from an earlier result.** Without a program, the model has to see each result before it can make the next call. So each step in the chain takes its own round trip. A program can pass the value from one step to the next by itself.
* **The next step depends on what a result says.** For example, the model might look something up and then take one of two actions, depending on what it finds. A program can check the result and choose the right action without waiting for the model.
* **The same tool needs to run many times.** For example, the model might need to check every item in a long list. A program can work through the whole list in one go.
* **Only part of a result is needed.** Some tools return much more information than the task needs. A program can keep only the useful parts. Less information goes back to the model, which saves {% data variables.product.prodname_ai_credits_short %}.

### Example with and without {% data variables.copilot.copilot_ptc %}

Suppose you're reviewing some code and you ask {% data variables.product.prodname_copilot_short %}, "Who manages the author of this code?"

To answer this question, {% data variables.product.prodname_copilot_short %} must make three tool calls, and each call needs a value from the one before:

1. Get the document, to find its author's ID.
1. Get the author's details, to find their manager's ID.
1. Get the manager's details, to find their name.

#### Without a program

Without {% data variables.copilot.copilot_ptc %}, this takes four round trips:

1. The model receives your question and asks for the document.
1. The model receives the document and asks for the author's details.
1. The model receives the author's details and asks for the manager's details.
1. The model receives the manager's details and writes the answer.

#### With a program

With {% data variables.copilot.copilot_ptc %}, it takes two round trips:

1. The model receives your question and writes a program that makes all three tool calls, passing each ID to the next call.
1. {% data variables.product.prodname_copilot_short %} runs the program, then passes the program's result—the manager's name—back to the model, which then writes the answer that {% data variables.product.prodname_copilot_short %} displays to you.

The saving is in round trips to the model, not in tool calls. The program still makes the three calls one after another, because each call needs the result of the one before.

### What determines the number of round trips?

Any task that involves the use of a tool, {% data variables.copilot.copilot_ptc %} always requires at least two round trips from {% data variables.product.prodname_copilot_short %} to the model and back. The first trip sends the prompt to the model and the model sends back instructions for {% data variables.product.prodname_copilot_short %} to call one or more tools, or to run a tool-calling program. In the second trip, results are sent to the model and the model replies with more instructions for {% data variables.product.prodname_copilot_short %}, or a final response.

Many tasks require more than two round trips. For example, when:

* {% data variables.product.prodname_copilot_short %} first has to find the right tool. When many tools are available, some are hidden until {% data variables.product.prodname_copilot_short %} searches for them. A program isn't permitted to search for tools.
* The task needs something that a program can't do, such as asking you a question or starting a subagent.
* The program contains a mistake, and the model has to fix it and run the program again.
* The program's results lead to more work, such as a follow-up program or some direct tool calls.
* You choose the **No, and tell Copilot why** option when you are prompted to approve use of a particular tool. When this happens, the model will try to find another way to complete the task.

A program doesn't always save round trips. A task that needs only one tool call gains nothing from a program. Neither do tool calls that don't depend on each other, because the model can already ask for these together. Two tool calls that depend on each other save at most one round trip, which might not be worth the extra work of writing a program. Programs help most with longer chains of calls, calls that are repeated for many items, and large results where only some of the information matters.

## What a program can't do

A program can act only through {% data variables.product.prodname_copilot_short %}'s tools, and it can't use all of them:

* **No direct access to your computer**: A program can't read or write files, use the network, run commands, install packages, or import code by itself. It can do these things only by calling {% data variables.product.prodname_copilot_short %}'s tools.
* **Only the tools {% data variables.product.prodname_copilot_short %} can already use**: A program can't call a tool that isn't available in the current session. This includes tools that are hidden until {% data variables.product.prodname_copilot_short %} searches for them.
* **Some actions must happen outside a program**: A program can't ask you a question, start or manage subagents, use skills, change mode (for example, to leave plan mode), finish a task, or start another program directly. Unless the model knows of an available tool to do these things, they must be done by {% data variables.product.prodname_copilot_short %}, outside of a program.
* **Text results only**: Programs work with text, including structured data such as JSON. If a tool returns images, {% data variables.product.prodname_copilot_short %} sees them after the program finishes successfully. Other non-text results aren't supported.
* **No memory between programs**: Each program starts fresh and can't keep information for a later program.
* **No undo**: If a program stops partway through, actions that it has already completed stay completed.

The environment that runs programs does not support the entire JavaScript language. This is a deliberate limitation to the code that a model can write.

## How permissions work with {% data variables.copilot.copilot_ptc %}

In an interactive session using manual approval, {% data variables.product.prodname_copilot_short %} asks you to approve each program that isn't already allowed before it runs. Then, while the program runs, {% data variables.product.prodname_copilot_short %} asks again for each tool call that needs your approval.

> [!NOTE]
> To check your permission mode in {% data variables.product.prodname_copilot_short %}, enter `/permissions show`.

### Approving a program

Before any of a program's code runs, {% data variables.product.prodname_copilot_short %} shows a **Run program** prompt. The prompt shows the program's code and says "Execute this JavaScript program. Its tool calls still require their normal permissions."

You can choose one of these options:

* **Yes**: The program runs.
* **Yes, and approve "run_program" for the rest of the session**: The program runs, and later programs in this session run without this prompt. You're still asked about the individual tool calls that programs make.
* **No**: The program doesn't run. {% data variables.product.prodname_copilot_short %} also stops working on the task and waits for your next message.
* **No, and tell {% data variables.product.prodname_copilot_short %} why**: The program doesn't run. {% data variables.product.prodname_copilot_short %} reads your reason and can try a different approach.

Approving a program never approves the tool calls inside it.

### Approving the tool calls a program makes

{% data variables.product.prodname_copilot_short %} checks each tool call when the program reaches it, not in advance. This is because a program often decides what to do next based on earlier results, so {% data variables.product.prodname_copilot_short %} can't know the full list of calls before the program starts.

Each call gets the same permission check as a direct call:

* Calls that wouldn't normally need your approval, such as reading files in your working directory or running read-only shell commands, run without a prompt.
* Calls that would normally need your approval, such as editing files or running other commands, pause the program until you answer.
* Approvals that you've already given still apply. For example, if you approved a command for the rest of the session, later calls to that command don't ask again.

If a program runs several tool calls at the same time, their prompts wait in a queue and appear one at a time.

### Other permission modes

The approval flow is different in other permission modes:

* **Allow all**: If you allow all permissions, for example with the `--allow-all` command line option, programs and their tool calls run without prompts. Deny rules still apply.
* **{% data variables.copilot.assisted_permissions_caps %}**: A model reviews the **Run program** request, including the program's code. It also reviews each of the program's tool calls that needs approval. If the program's code is very long (more than about 16,000 characters), it isn't reviewed automatically. Instead, {% data variables.product.prodname_copilot_short %} asks you, or refuses the program if it can't ask you. For more information, see [AUTOTITLE](/copilot/concepts/customizations/allowing-safe-commands).
* **Non-interactive mode**: When you run {% data variables.copilot.copilot_cli_short %} with `-p`, it can't ask you anything. A program runs only if it's approved by `--allow-all-tools`, `--allow-all`, or `--assisted-approval`. Otherwise, the program is refused.
* **Autopilot**: If you choose manual approval when you switch to autopilot, requests that need approval are refused automatically. This includes requests to run programs.

### Stopping a program

To stop a running program, press <kbd>Ctrl</kbd>+<kbd>C</kbd>, or press <kbd>Esc</kbd> twice. This also stops {% data variables.product.prodname_copilot_short %}'s work on the current task. If a permission prompt is showing, pressing <kbd>Esc</kbd> once refuses the request and stops the task.

When a program stops, tool calls that are still running are canceled. Calls that have already finished keep their effects.

## Viewing a program's code

You can see the code of a program that {% data variables.product.prodname_copilot_short %} writes in these ways:

* **Before it runs**: If you are prompted to approve permission for the program to run, the **Run program** prompt shows the program's JavaScript code.
* **By asking {% data variables.product.prodname_copilot_short %}**: After a program runs, you can ask {% data variables.product.prodname_copilot_short %} to show you its code. For example, "Show me the code of the last program you ran." This works while the program is still part of the conversation. After the conversation is compacted, the code might no longer be available.
* **In the timeline**: The program is included in the conversation timeline in a **Run program** entry, with its tool calls and their results listed underneath. In {% data variables.copilot.copilot_cli_short %}, only the beginning of the program's code is shown in the conversation.
* **By exporting the session**: Use the share feature to save the current session conversation, including the code of each program that has finished.

## Security considerations

These safeguards apply to programs:

* **A restricted environment**: Programs run in a JavaScript environment that's built into {% data variables.product.prodname_copilot_short %}, on the computer where {% data variables.product.prodname_copilot_short %} is running. A program can't reach your files, network, or system by itself. It can act only through {% data variables.product.prodname_copilot_short %}'s tools. These restrictions are built in, and you can't change them.
* **The usual checks for every tool call**: Each tool call that a program makes goes through the same permission rules, prompts, reviews, hooks, and organization policies as a direct tool call.
* **Your sandbox settings for shell commands**: Shell commands that a program runs use your {% data variables.copilot.copilot_cli_short %} sandbox settings, in the same way as other shell commands. For more information, see [AUTOTITLE](/copilot/concepts/security-governance-and-network-settings/about-cloud-and-local-sandboxes).
* **No control from repositories**: A repository's settings files can't turn on {% data variables.copilot.copilot_ptc %}.

When you use {% data variables.copilot.copilot_ptc %}, keep these points in mind:

* A program can pass information from one tool to another without the AI model seeing it in between. Review the code in the **Run program** prompt, especially when a program reads sensitive data and then writes files or sends data over the network.
* Think carefully before you approve `run_program` for the rest of a session in which you're working with sensitive information.
* Stopping a program doesn't undo actions that it has already completed.

<a id="programs-and-hooks"></a>

## How {% data variables.copilot.copilot_ptc %} affects hooks

If you use hooks to run your own commands while {% data variables.product.prodname_copilot_short %} works, your hooks also run for programs. For more information, see [AUTOTITLE](/copilot/concepts/customizations/hooks).

Tool hooks run both for the program itself and for each tool call that the program makes:

* **For the program**: Hooks see the tool name `run_program`. The program's code is in the tool arguments.
* **For each tool call the program makes**: Hooks see that tool's own name and arguments. They run when the program reaches the call.

`preToolUse` hooks run before the program starts, and before each tool call that the program makes:

* A `deny` decision for `run_program` stops the program from running.
* A `deny` decision for one of the program's tool calls means the program is told that the call was denied.
* An `ask` decision shows a prompt as usual.

`postToolUse` hooks run only after a successful call, including after a program that finishes successfully. `postToolUseFailure` hooks run after a call that fails. Neither runs for a call that was refused or timed out. In a `postToolUse` hook:

* A `modifiedResult` for one of the program's tool calls changes what the program receives.
* A `modifiedResult` for `run_program` changes what the model receives. For example, you can use this to redact a value from the program's result.
* Extra context that you add after one of the program's tool calls reaches the model after the program finishes. The program doesn't see it.

To review every program before it runs, use a `preToolUse` hook that matches `run_program`, and read the code from the tool arguments. A `postToolUse` hook isn't suitable for this, because it doesn't run for programs that fail or are refused. For details of hook inputs and outputs, see [AUTOTITLE](/copilot/reference/hooks-reference).

## Further reading

* [AUTOTITLE](/copilot/reference/copilot-cli-reference/cli-config-dir-reference)
* [AUTOTITLE](/copilot/reference/copilot-cli-reference/cli-command-reference)
