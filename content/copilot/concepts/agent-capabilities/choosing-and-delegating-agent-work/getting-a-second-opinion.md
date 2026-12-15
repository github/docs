---
title: Getting a second opinion with the rubber duck agent
shortTitle: Getting a second opinion
allowTitleToDifferFromFilename: true
intro: 'Use the rubber duck agent to get an independent critique of plans, code, and tests in {% data variables.copilot.copilot_cli %} or the {% data variables.copilot.github_copilot_app %}.'
versions:
  feature: copilot
redirect_from:
  - /copilot/concepts/agents/copilot-cli/rubber-duck
contentType: concepts
category:
  - Learn about Copilot
docsTeamMetrics:
  - copilot-cli
---

## Introduction

Rubber duck is a built-in agent available in {% data variables.copilot.copilot_cli %} and the {% data variables.copilot.github_copilot_app %}. It acts as a constructive critic. While working on a task, the main agent for a session can pass its current plan, design, implementation, or tests to the rubber duck agent for review. The rubber duck agent looks for blind spots, design flaws, and substantive issues, and reports back with concrete, actionable feedback. {% data variables.product.prodname_copilot_short %} then takes that critique into account before continuing.

The rubber duck agent is designed to review proposed changes, not to make file changes itself. The main agent for the session decides what to do with the feedback.

## Why "rubber duck"?

The name comes from a long-standing technique in software engineering called **rubber ducking** in which you explain your code, or proposed solution, to an inanimate object—traditionally a rubber duck. The idea is that by articulating your thinking, you often uncover mistakes, misunderstandings, or logical flaws.

The rubber duck agent applies a similar idea to {% data variables.product.prodname_copilot_short %}. Before moving ahead with a non-trivial change, {% data variables.product.prodname_copilot_short %} can stop, articulate its current thinking, and have it scrutinized by an independent reviewer. Unlike a real rubber duck, this one talks back: it returns a structured critique that {% data variables.product.prodname_copilot_short %} can act on.

## Second opinion from another model

By default, the rubber duck agent runs on a **different AI model from the one driving your session**. {% data variables.product.prodname_copilot_short %} picks a critic model that contrasts with the current session model. For example, if you have chosen to use a Claude model for your session, the rubber duck agent may use a GPT model as the critic. With this default, {% data variables.product.prodname_copilot_short %} only uses the rubber duck agent if a suitable complementary model is available.

The benefit of using a different model is that the critic is less likely to share the same blind spots, biases, or failure modes as the model that produced the work. You effectively get two independent perspectives on the same problem.

With the default model setting, the critic is selected each time the rubber duck agent is invoked, based on your current session model. If you switch models during a session, the next invocation picks a critic for the new session model. In {% data variables.copilot.copilot_cli_short %}, you can change which model the critic uses. Enter `/subagents`, select `rubber-duck`, then select **Model**. Choose **Inherit session model** to make the critic always use the same model as your session. You lose the benefit of a second perspective. However, the rubber duck agent is then available even when no suitable complementary model exists. Or choose **Specific model** to always use a model that you pick, whatever your session model is.

## What the rubber duck agent does

When the rubber duck agent is consulted, it:

1. **Reads the work in context.** It understands what the code, design, or proposal is trying to accomplish, how it integrates with the rest of the system, and what assumptions exist.
1. **Identifies real issues.** It looks for bugs, logic errors, security vulnerabilities, design flaws, anti-patterns, performance bottlenecks, and other problems that genuinely matter to the success of the task.
1. **Recommends specific fixes.** For each issue it finds, it states the issue, its impact, and a concrete suggested change.
1. **Categorizes its feedback** by severity:
   * **Blocking issues**—must be fixed for the work to succeed.
   * **Non-blocking issues**—should be fixed to improve quality, but won't prevent success.
   * **Suggestions**—lower-priority improvements that still have a real impact on the outcome.
1. **Only reports findings that matter.** If it finds no issues, it says so explicitly. The rubber duck agent is configured not to comment on style, formatting, naming conventions, grammar in comments, minor refactors, or best practices that don't prevent actual problems.

The rubber duck agent has read-only access to your codebase via the standard exploration tools. It cannot edit files or run commands that change your environment.

## Manually invoking the rubber duck agent

By default, the rubber duck agent is not automatically invoked. You need to explicitly ask {% data variables.product.prodname_copilot_short %} for a critique each time you want one. For example, after asking {% data variables.product.prodname_copilot_short %} to produce a plan of work, you could enter a prompt such as:

```copilot
Rubber duck your plan.
```

Or part way through a series of changes, you could prompt:

```copilot
Get a critique of the changes you've made so far.
```

You can also invoke the rubber duck agent with a slash command:

```copilot
/rubber-duck What edge cases are missing?
```

## Auto-invoking the rubber duck agent

In {% data variables.copilot.copilot_cli_short %}, if you want {% data variables.product.prodname_copilot_short %} to proactively consult the rubber duck agent without being asked, you can turn on auto-invocation for the agent from the `/subagents` picker.

1. In an interactive {% data variables.copilot.copilot_cli_short %} session, enter `/subagents`.
1. Use the keyboard arrow keys to select the rubber duck agent, then press <kbd>Enter</kbd>.
1. Select **Proactive invocation** then press <kbd>Enter</kbd> to toggle the setting between off and on.
1. Use the escape key to exit the `/subagents` picker.

Turning on auto-invocation for the rubber duck agent in this way updates your {% data variables.product.prodname_copilot_short %} settings file (typically `~/.copilot/settings.json`), so that your choice of setting persists for future sessions:

```json
{
  "subagents": {
    "agents": {
      "rubber-duck": {
        "autoInvoke": true
      }
    }
  }
}
```

When automatic invocation is enabled, {% data variables.product.prodname_copilot_short %} is instructed to consult the rubber duck agent at high-leverage moments rather than only when stuck. Typical situations include:

* **After planning a non-trivial change, but before implementing it.** This is the highest-leverage moment to catch design flaws, while course corrections are still cheap.
* **Mid-implementation,** to check for blind spots in a complex piece of work.
* **After writing tests,** to validate that test coverage is comprehensive and that the behavior actually satisfies your original request.
* **Reactively, when {% data variables.product.prodname_copilot_short %} hits repeated failures or unexpected results,** to get an independent analysis of the problem rather than retrying the same approach.

For small, well-understood changes {% data variables.product.prodname_copilot_short %} typically skips the rubber duck agent.

When {% data variables.product.prodname_copilot_short %} consults the rubber duck agent, it summarizes the resulting critique in the session output rather than repeating it verbatim—for example, "The critique pointed out a blind spot in my plan around X, so I updated my plan to address that."

## Benefits of using the rubber duck agent

* **Catches issues early.** Most non-trivial tasks that fail have problems that a critique could have caught at the planning stage. Getting feedback before code is written is preferable to fixing problems later in the process.

  > [!NOTE]
  > Consulting the rubber duck agent runs an additional reasoning pass, so it adds some latency and involves additional model usage. The upside is that spending a little more time and resources up front can save you time and model usage overall by catching issues early and by reducing the number of failed attempts to complete a task.

* **Reduces single-model blind spots.** With the default model setting, the agent uses a model from a different family to get a different perspective on the original work.
* **Improves quality of complex changes.** Architectural decisions, multi-file changes, and unfamiliar codebases all benefit from a second opinion before {% data variables.product.prodname_copilot_short %} commits to an approach.
* **Stays out of the way for simple tasks.** {% data variables.product.prodname_copilot_short %} only consults the rubber duck agent when the work is non-trivial, so it doesn't slow down quick edits and obvious fixes.

## Further reading

* [AUTOTITLE](/copilot/concepts/customizations/custom-agents#built-in-agents)
