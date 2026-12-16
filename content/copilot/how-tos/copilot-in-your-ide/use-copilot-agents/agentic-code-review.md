---
title: Requesting an agentic code review in your IDE
shortTitle: Agentic code review
intro: 'Use the `/review` command in agent mode to get feedback on code changes without leaving your IDE.'
defaultTool: vscode
versions:
  feature: copilot
contentType: how-tos
category:
  - Author and optimize with Copilot
---

You can use the `/review` command in {% data variables.copilot.copilot_chat_short %} to request a review of your code changes in your IDE.

The steps to open agent mode differ by IDE. Click the tabs above for instructions.

<!-- --------------------- -->
<!-- VS Code -->
<!-- --------------------- -->

{% vscode %}

## Requesting a review

{% data reusables.copilot.open-chat-vs-code %}
1. At the bottom of the chat view, select **Agent** from the agents dropdown.
1. In the chat prompt box, type `/review` and press <kbd>Enter</kbd>.
1. Read the review feedback in chat. Ask follow-up questions or request changes in the same session.

{% endvscode %}

<!-- --------------------- -->
<!-- Visual Studio -->
<!-- --------------------- -->

{% visualstudio %}

## Requesting a review

1. In the {% data variables.product.prodname_vs %} menu bar, click **View**, then click **{% data variables.copilot.copilot_chat %}**.
1. At the bottom of the chat panel, select **Agent** from the mode dropdown.
1. In the chat prompt box, type `/review` and press <kbd>Enter</kbd>.
1. Read the review feedback in chat. Ask follow-up questions or request changes in the same session.

{% endvisualstudio %}

<!-- --------------------- -->
<!-- Xcode -->
<!-- --------------------- -->

{% xcode %}

## Requesting a review

1. Open the {% data variables.copilot.copilot_chat_short %} window by clicking **Editor** in the menu bar, then **{% data variables.product.prodname_copilot %}**, then **Open Chat**.
1. At the bottom of the chat window, select **Agent** from the agents dropdown.
1. In the chat prompt box, type `/review` and press <kbd>Enter</kbd>.
1. Read the review feedback in chat. Ask follow-up questions or request changes in the same session.

{% endxcode %}

<!-- --------------------- -->
<!-- JetBrains -->
<!-- --------------------- -->

{% jetbrains %}

## Requesting a review

1. Open the {% data variables.copilot.copilot_chat_short %} window by clicking the **{% data variables.copilot.copilot_chat %}** icon at the right side of the JetBrains IDE window.
1. At the bottom of the chat panel, select **Agent** from the agents dropdown.
1. In the chat prompt box, type `/review` and press <kbd>Enter</kbd>.
1. Read the review feedback in chat. Ask follow-up questions or request changes in the same session.

{% endjetbrains %}

## Further reading

* [AUTOTITLE](/copilot/how-tos/copilot-in-your-ide/use-copilot-agents/use-agent-mode)
* [AUTOTITLE](/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/code-review)
