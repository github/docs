---
title: Supported AI models in GitHub Copilot
shortTitle: Supported models
allowTitleToDifferFromFilename: true
intro: 'Learn about the supported AI models in {% data variables.product.prodname_copilot %}.'
versions:
  feature: copilot
category:
  - Learn about Copilot
redirect_from:
  - /copilot/using-github-copilot/using-claude-sonnet-in-github-copilot
  - /copilot/using-github-copilot/ai-models/using-claude-sonnet-in-github-copilot
  - /copilot/using-github-copilot/ai-models/using-claude-in-github-copilot
  - /copilot/using-github-copilot/ai-models/using-gemini-flash-in-github-copilot
  - /copilot/using-github-copilot/ai-models/using-gemini-in-github-copilot
  - /copilot/using-github-copilot/ai-models/using-openai-gpt-41-in-github-copilot
  - /copilot/using-github-copilot/ai-models/using-openai-o3-in-github-copilot
  - /copilot/using-github-copilot/ai-models/using-openai-o4-mini-in-github-copilot
  - /copilot/using-github-copilot/ai-models/supported-ai-models-in-copilot
  - /copilot/reference/ai-models/supported-ai-models-in-copilot
contentType: reference
---

{% data variables.product.prodname_copilot %} supports multiple AI models, each with different strengths. Some prioritize speed and cost-efficiency, while others are optimized for accuracy, reasoning, or multimodal inputs. The right model depends on your task. For a side-by-side comparison to help you choose, see [AUTOTITLE](/copilot/reference/ai-models/model-comparison).

The models available to you depend on your {% data variables.product.prodname_copilot_short %} plan and where you're using {% data variables.product.prodname_copilot_short %}, such as {% data variables.product.prodname_dotcom_the_website %} or an IDE.

> [!NOTE]
> Model availability is subject to change. Some models may be replaced or updated over time.

For all of the default AI models, input prompts and output completions run through {% data variables.product.prodname_copilot %}'s content filters for harmful, offensive, or off-topic content, and for public code matching when enabled.

## Supported AI models in {% data variables.product.prodname_copilot_short %}

This table lists the AI models available in {% data variables.product.prodname_copilot_short %}, along with their release status.

{% rowheaders %}

| Model name                                             | Provider  | Release status             |
|--------------------------------------------------------|-----------|----------------------------|
| {% for model in tables.copilot.model-release-status %} |
| {{ model.name }}{% if model.name == 'GPT-5.4 nano' %}[^gpt54nano]{% endif %}{% if model.name == 'MAI Code 2' or model.name == 'MAI Code 2 Flash' %}[^mai-models]{% endif %}{% if model.name == 'Claude Fable 5.1' or model.name == 'Claude Fable 5.2' %}[^claude-fable-5]{% endif %}{% if model.name == 'Claude Opus 5.6' %}[^claude-opus-56]{% endif %}| {{ model.provider }} | {{ model.release_status }} |
| {% endfor %}                                           |

{% endrowheaders %}

[^claude-fable-5]: When {% data variables.copilot.claude_fable_51 %} or {% data variables.copilot.claude_fable_52 %} is used, Anthropic retains data, including prompts and outputs, by default to operate safety classifiers that detect harmful use. Customers can request to use {% data variables.copilot.claude_fable_51 %} or {% data variables.copilot.claude_fable_52 %} with zero data retention (ZDR) through the end of 2026 under a time-bound exemption while Anthropic rolls out Enterprise Frontier Safeguards (EFS). After that point, continued use of these models would require EFS, which will enable eligible customers to keep their data under their own control while also enabling automated safety monitoring. For an enterprise that has been approved and configured for this type of access, {% data variables.copilot.claude_fable_51 %} and {% data variables.copilot.claude_fable_52 %} requests will use the ZDR endpoint through the end of 2026 when the models are enabled. To learn whether your enterprise is eligible and request access, contact your {% data variables.product.github %} account team. Approval for access does not automatically enable {% data variables.copilot.claude_fable_51 %} or {% data variables.copilot.claude_fable_52 %}. An enterprise or organization administrator must still enable each model before users can access it. Other Claude models, except for {% data variables.copilot.claude_fable_51 %}, {% data variables.copilot.claude_fable_52 %}, and {% data variables.copilot.claude_opus_56 %}, continue to operate under ZDR. Customers who enable a Fable model with ZDR agree to use this model only for internal operations, including to develop and evaluate products for their own customers. They may not make the model endpoints or outputs available externally. To enable these models, see [AUTOTITLE](/copilot/how-tos/copilot-on-github/set-up-copilot/configure-access-to-ai-models).

[^claude-opus-56]: When {% data variables.copilot.claude_opus_56 %} is used, Anthropic retains data, including prompts and outputs, by default to operate safety classifiers that detect harmful use. Certain eligible {% data variables.copilot.copilot_business_short %} and {% data variables.copilot.copilot_enterprise_short %} customers may be approved for zero data retention (ZDR) access. To learn whether your organization qualifies, contact your {% data variables.product.github %} account team. {% data variables.contact.github_support %} cannot determine eligibility or enable access. Customers who use {% data variables.copilot.claude_opus_56 %} with ZDR agree to use it only for internal operations, including to develop and evaluate products for their own customers. They may not make the model endpoints or outputs available externally. To enable this model, see [AUTOTITLE](/copilot/how-tos/copilot-on-github/set-up-copilot/configure-access-to-ai-models).

## Supported AI models for {% data variables.copilot.copilot_auto_model_selection_short_cap_a %} and {% data variables.copilot.copilot_fusion_short %}

This table lists the supported AI models for {% data variables.copilot.copilot_auto_model_selection_short_cap_a %} and {% data variables.copilot.copilot_fusion_short %}. Available models may be limited by model policies. As the long term support model, {% data variables.copilot.gpt_53_codex %} will be used in the event no other models are available. See [AUTOTITLE](/copilot/concepts/models/fallback-and-lts-models) and [AUTOTITLE](/copilot/concepts/models/auto-model-selection).

{% rowheaders %}

| Model | Provider |
| --- | --- |
| {% for model in tables.copilot.auto-model-selection %} |
| {{ model.name }}{% if model.name == 'Claude Opus 5.6' %}[^claude-opus-56-fusion]{% endif %} | {{ model.provider }} |
| {% endfor %} |

{% endrowheaders %}

[^claude-opus-56-fusion]: In {% data variables.copilot.copilot_fusion_short %}, {% data variables.copilot.claude_opus_56 %} is only available for {% data variables.copilot.copilot_business_short %} and {% data variables.copilot.copilot_enterprise_short %}, subject to your model policies.

## Models with extended capabilities

The latest {% data variables.product.prodname_copilot_short %} models support the following extended capabilities.

* **1 million token context window**: Allows the model to process significantly more content in a single session. This is useful when working across large codebases, long documents, or complex multi-file projects. When you select a supported model, you can choose between the default context size or the extended (1 million token) context.
* **Configurable reasoning levels**: Controls the depth of the model's reasoning process before it generates a response. When you select a supported model, you can choose which reasoning level you want to use. Higher reasoning levels can improve the quality of responses to complex problems.

Choosing a larger context window or higher reasoning will impact {% data variables.product.prodname_ai_credits_short %} consumption; more tokens will be consumed, so more credits will be used. For this reason, we recommend that you use the regular context window and regular reasoning by default, selecting the larger context window and higher reasoning for more complex tasks only.

> [!NOTE]
> * The 1 million token context window is available in {% data variables.product.prodname_vscode %} and {% data variables.copilot.copilot_cli_short %} only.
> * Configurable reasoning levels are available in {% data variables.product.prodname_vscode %}, {% data variables.copilot.copilot_cli_short %}, and {% data variables.copilot.copilot_cloud_agent %}.
> * Some models have extended capability pricing see [AUTOTITLE](/copilot/reference/copilot-billing/models-and-pricing#pricing-tables)

{% rowheaders %}

| Model | 1 million token context window | Configurable reasoning |
| --- | --- | --- |
| {% data variables.copilot.claude_sonnet_46 %} | {% octicon "check" aria-label="Supported" %} | {% octicon "check" aria-label="Supported" %} |
| {% data variables.copilot.claude_opus_48 %} | {% octicon "check" aria-label="Supported" %} | {% octicon "check" aria-label="Supported" %} |
| {% data variables.copilot.claude_opus_55 %} | {% octicon "check" aria-label="Supported" %} | {% octicon "check" aria-label="Supported" %} |
| {% data variables.copilot.claude_opus_56 %} | {% octicon "check" aria-label="Supported" %} | {% octicon "check" aria-label="Supported" %} |
| {% data variables.copilot.claude_sonnet_5 %} | {% octicon "check" aria-label="Supported" %} | {% octicon "check" aria-label="Supported" %} |
| {% data variables.copilot.claude_sonnet_55 %} | {% octicon "check" aria-label="Supported" %} | {% octicon "check" aria-label="Supported" %} |
| {% data variables.copilot.claude_sonnet_56 %} | {% octicon "check" aria-label="Supported" %} | {% octicon "check" aria-label="Supported" %} |
| {% data variables.copilot.claude_haiku_55 %} | {% octicon "check" aria-label="Supported" %} | {% octicon "check" aria-label="Supported" %} |
| {% data variables.copilot.claude_fable_51 %} | {% octicon "check" aria-label="Supported" %} | {% octicon "check" aria-label="Supported" %} |
| {% data variables.copilot.claude_fable_52 %} | {% octicon "check" aria-label="Supported" %} | {% octicon "check" aria-label="Supported" %} |
| {% data variables.copilot.gpt_53_codex %} | {% octicon "check" aria-label="Supported" %} | {% octicon "check" aria-label="Supported" %} |
| {% data variables.copilot.gpt_56_luna %} | {% octicon "check" aria-label="Supported" %} | {% octicon "check" aria-label="Supported" %} |
| {% data variables.copilot.gpt_56_sol %} | {% octicon "check" aria-label="Supported" %} | {% octicon "check" aria-label="Supported" %} |
| {% data variables.copilot.gpt_6_astra %} | {% octicon "check" aria-label="Supported" %} | {% octicon "check" aria-label="Supported" %} |
| {% data variables.copilot.gpt_6_luna %} | {% octicon "check" aria-label="Supported" %} | {% octicon "check" aria-label="Supported" %} |
| {% data variables.copilot.gpt_6_sol %} | {% octicon "check" aria-label="Supported" %} | {% octicon "check" aria-label="Supported" %} |
| {% data variables.copilot.gpt_61_sol %} | {% octicon "check" aria-label="Supported" %} | {% octicon "check" aria-label="Supported" %} |
| {% data variables.copilot.gpt_61_terra %} | {% octicon "check" aria-label="Supported" %}  | {% octicon "check" aria-label="Supported" %}  |
| {% data variables.copilot.gpt_62_astra %} | {% octicon "check" aria-label="Supported" %} | {% octicon "check" aria-label="Supported" %} |
| {% data variables.copilot.gpt_62_sol %} | {% octicon "check" aria-label="Supported" %} | {% octicon "check" aria-label="Supported" %} |
| {% data variables.copilot.gpt_63_astra %} | {% octicon "check" aria-label="Supported" %} | {% octicon "check" aria-label="Supported" %} |
| {% data variables.copilot.kimi_k31_pro %} | {% octicon "check" aria-label="Supported" %} | {% octicon "check" aria-label="Supported" %} |
| {% data variables.copilot.mai_code_2 %} | {% octicon "check" aria-label="Supported" %} | {% octicon "check" aria-label="Supported" %} |
| {% data variables.copilot.mai_code_2_flash %} | {% octicon "check" aria-label="Supported" %} | {% octicon "check" aria-label="Supported" %} |

{% endrowheaders %}

## Supported AI models per client

The following table shows which models are available in each client.

{% rowheaders %}

| Model | {% data variables.product.prodname_dotcom_the_website %} | {% data variables.copilot.copilot_cli_short %} | {% data variables.product.prodname_vscode %} | {% data variables.product.prodname_vs %} | Eclipse | Xcode | JetBrains IDEs |
| --- | --- | --- | --- | --- | --- | --- | --- |
| {% for model in tables.copilot.model-supported-clients %} |
| {{ model.name }}{% if model.name == 'GPT-5.4 nano' %}[^gpt54nano]{% endif %} | {% if model.dotcom == true %}{% octicon "check" aria-label="Included" %}{% else %}{% octicon "x" aria-label="Not included" %}{% endif %} | {% if model.cli == true %}{% octicon "check" aria-label="Included" %}{% else %}{% octicon "x" aria-label="Not included" %}{% endif %} | {% if model.vscode == true %}{% octicon "check" aria-label="Included" %}{% else %}{% octicon "x" aria-label="Not included" %}{% endif %} | {% if model.vs == true %}{% octicon "check" aria-label="Included" %}{% else %}{% octicon "x" aria-label="Not included" %}{% endif %} | {% if model.eclipse == true %}{% octicon "check" aria-label="Included" %}{% else %}{% octicon "x" aria-label="Not included" %}{% endif %} | {% if model.xcode == true %}{% octicon "check" aria-label="Included" %}{% else %}{% octicon "x" aria-label="Not included" %}{% endif %} | {% if model.jetbrains == true %}{% octicon "check" aria-label="Included" %}{% else %}{% octicon "x" aria-label="Not included" %}{% endif %} |
| {% endfor %} |

{% endrowheaders %}

> [!NOTE]
> In {% data variables.product.prodname_vscode %} you can add more models than those that are available by default with your {% data variables.product.prodname_copilot_short %} subscription. See [AUTOTITLE](/copilot/how-tos/copilot-in-your-ide/chat-with-copilot/change-the-chat-model?tool=vscode#adding-more-models).

## Minimum IDE versions for recent models

Some {% data variables.product.prodname_copilot_short %} models require minimum versions of supported IDEs or {% data variables.product.prodname_copilot_short %} extensions or plugins. The table below lists the minimum versions known from changelog entries or provided release guidance. This information is tentative and subject to change as model support rolls out. For best results, keep your IDE and {% data variables.product.prodname_copilot_short %} extension or plugin updated to the latest available version.

{% rowheaders %}

| Model                                                    | {% data variables.product.prodname_vscode %} | {% data variables.product.prodname_vs %} | JetBrains IDEs | Xcode | Eclipse |
|----------------------------------------------------------|----------------------------------------------|------------------------------------------|----------------|-------|---------|
| {% data variables.copilot.gemini_4_carbon %}     | TBD | TBD                            | TBD | TBD | TBD |
| {% data variables.copilot.gemini_4_hydrogen %}   | TBD | TBD                            | TBD | TBD | TBD |
| {% data variables.copilot.gemini_helium %}       | TBD | TBD                            | TBD | TBD | TBD |
| {% data variables.copilot.gemini_4_neon %}       | TBD | TBD                            | TBD | TBD | TBD |
| {% data variables.copilot.gpt_53_codex %}        | `v1.104.1` | `17.14.19`                     | `1.5.61` | `0.45.0` | `0.13.0` |
| {% data variables.copilot.gpt_56_luna %}         | `1.128.0` | TBD | TBD | TBD | TBD |
| {% data variables.copilot.gpt_56_sol %}          | `1.128.0` | TBD | TBD | TBD | TBD |
| {% data variables.copilot.gpt_6_astra %}         | `1.136.1` | `17.14.19` | TBD | TBD | TBD |
| {% data variables.copilot.gpt_6_luna %}          | TBD | `17.14.19` | TBD | TBD | TBD |
| {% data variables.copilot.gpt_6_sol %}           | TBD | `17.14.19` | TBD | TBD | TBD |
| {% data variables.copilot.gpt_61_sol %}          | TBD | `17.14.19` | TBD | TBD | TBD |
| {% data variables.copilot.gpt_61_terra %}        | TBD | TBD | TBD | TBD | TBD |
| {% data variables.copilot.gpt_62_astra %}        | TBD | TBD | TBD | TBD | TBD |
| {% data variables.copilot.gpt_62_sol %}          | TBD | TBD | TBD | TBD | TBD |
| {% data variables.copilot.gpt_63_astra %}        | `v1.148` | `17.14.19` | TBD | TBD | TBD |
| {% data variables.copilot.claude_opus_55 %}      | TBD | `17.14.6` | TBD | TBD | TBD |
| {% data variables.copilot.claude_opus_56 %}      | TBD | TBD | TBD | TBD | TBD |
| {% data variables.copilot.claude_sonnet_5 %}  | `v1.124` | `17.14.6` | TBD | TBD | TBD |
| {% data variables.copilot.claude_sonnet_55 %} | TBD | `17.14.6` | TBD | TBD | TBD |
| {% data variables.copilot.claude_sonnet_56 %} | TBD | TBD | TBD | TBD | TBD |
| {% data variables.copilot.claude_haiku_55 %}  | TBD | TBD | TBD | TBD | TBD |
| {% data variables.copilot.claude_fable_51 %}    | TBD | TBD                    | TBD | TBD | TBD |
| {% data variables.copilot.claude_fable_52 %}    | TBD | TBD                    | TBD | TBD | TBD |
| {% data variables.copilot.kimi_k31_pro %} | `v1.148` | `17.14.22` or `18.1.0` | TBD | TBD | TBD |
| {% data variables.copilot.mai_code_2 %}          | TBD | `17.14.6` | TBD | TBD | TBD |
| {% data variables.copilot.mai_code_2_flash %}    | TBD | `17.14.6` | TBD | TBD | TBD |
| {% data variables.copilot.grok_45 %}             | TBD | `17.14.19` | TBD | TBD | TBD |
| {% data variables.copilot.grok_47 %}             | TBD | `17.14.19` | TBD | TBD | TBD |

{% endrowheaders %}

> [!NOTE]
>
> * For {% data variables.copilot.gpt_53_codex %} in {% data variables.product.prodname_vscode %}, `v1.108` and later provide improved prompting and response quality.
> * "No minimum listed" means the reviewed changelog or release guidance did not specify a minimum version, not that all older versions are supported.
> * Even when a model appears in the model picker on older supported versions, prompting and model behavior may work best with the latest IDE and {% data variables.product.prodname_copilot_short %} extension or plugin versions.

## Supported AI models per {% data variables.product.prodname_copilot_short %} plan

The following table shows which AI models are available in each {% data variables.product.prodname_copilot_short %} plan. For more information about the plans, see [AUTOTITLE](/copilot/get-started/plans).

{% data reusables.copilot.available-models-per-plan %}

> [!NOTE]
> * If you're an organization or enterprise owner, you can enable or restrict access to specific models for your members. See [AUTOTITLE](/copilot/how-tos/copilot-on-github/set-up-copilot/configure-access-to-ai-models#setup-for-organization-and-enterprise-plans).

## Fallback and long-term support (LTS) models

For more information about fallback and LTS models, see [AUTOTITLE](/copilot/concepts/models/fallback-and-lts-models).

## Evaluation models

{% data variables.product.prodname_copilot %} offers access to evaluation models.

> [!IMPORTANT]
> * Testing revealed evaluation models may perform worse than other models on security-related, or other categories of prompts.
> * Users should always carefully review and validate code, including code security, using a range of models and with a thorough human review before incorporating suggestions into production.

Evaluation models may appear in the product with codenames rather than official model or provider names. These models come from or are fine-tuned by one or more of the following providers: Microsoft, OpenAI, Anthropic, and Google. Data handling for each provider is limited to {% data variables.product.github %}'s existing agreement with that provider, and evaluation models undergo {% data variables.product.github %} and Microsoft testing and verification before release.

Evaluation models may be added, updated, or removed without notice. Availability and rate limits may differ from generally available models.

Access to evaluation models in {% data variables.copilot.copilot_auto_model_selection_short %}  for users {% data variables.product.prodname_copilot_short %} plans for individuals is governed by a policy. To disable evaluation models:

{% data reusables.user-settings.access_settings %}
{% data reusables.enterprise-accounts.ai-controls-tab %}
1. For the **Evaluation models in {% data variables.product.prodname_copilot_short %} {% data variables.copilot.copilot_auto_model_selection_short %}** setting, select **Disabled** from the dropdown.

[^mai-models]: MAI models are continuously improving models. Performance and behavior may evolve over time as new checkpoints are released.

## Utility models

Utility models power background features across surfaces, and cannot be disabled or selected in the model picker. See [AUTOTITLE](/copilot/concepts/models/utility-models).

## Models eligible for default enablement

{% data reusables.copilot.model-autoenablement %}

{% data reusables.copilot.model-autoenablement-excluded-models %}

## Text watermarking

To support transparency about AI-generated content, {% data variables.product.prodname_copilot_short %} uses text watermarking from model providers for text that models generate. A text watermark is an imperceptible signal embedded in the generated text. People can't see it, but detection tools can use it to identify the text as AI-generated.

Each model provider applies its own watermarking technique, so the tools that can detect a watermark vary by provider. Because the watermark is part of the text itself, substantially editing, paraphrasing, or translating the text can weaken or remove it.

Not all {% data variables.product.prodname_copilot_short %} output is watermarked. For example, output from some models and utility models, and {% data variables.copilot.next_edit_suggestions %}, might not include a watermark.

For information about provenance signals on images that {% data variables.product.prodname_copilot_short %} generates, see [AUTOTITLE](/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/image-generation#content-provenance-and-safety).

## Model support

If a particular model seems unavailable, refer to the model vendor's support page for the latest information about its availability. If more than one model from different vendors is unavailable, contact {% data variables.contact.contact_support_page %} or refer to the [GitHub status page](https://www.githubstatus.com/) for additional information.

## Model retirement history

The following table lists AI models that are retired or scheduled for retirement from {% data variables.product.prodname_copilot_short %}, along with their retirement dates and suggested alternatives.

{% rowheaders %}

| Model name                                                  | Retirement date             | Suggested alternative             |
|-------------------------------------------------------------|-----------------------------|-----------------------------------|
| {% for model in tables.copilot.model-deprecation-history %} |
| {{ model.name }}{% if model.name == 'Claude Sonnet 4.6' %}[^claude-sonnet-46-annual]{% endif %}{% if model.name == 'Claude Opus 4.8' %}[^claude-opus-48-annual]{% endif %}{% if model.name == 'Claude Haiku 4.5' %}[^claude-haiku-45-annual]{% endif %} | {{ model.retirement_date }} | {{ model.suggested_alternative }} |
| {% endfor %}                                                |

{% endrowheaders %}

[^claude-sonnet-46-annual]: {% data variables.copilot.claude_sonnet_46 %} remains available to individual {% data variables.product.prodname_copilot_short %} subscribers on annual plans. The retirement of {% data variables.copilot.claude_sonnet_46 %} does not apply to these subscribers.

[^claude-opus-48-annual]: {% data variables.copilot.claude_opus_48 %} remains available to individual {% data variables.product.prodname_copilot_short %} subscribers on annual plans. The retirement of {% data variables.copilot.claude_opus_48 %} does not apply to these subscribers.

[^claude-haiku-45-annual]: {% data variables.copilot.claude_haiku_45 %} remains available to individual {% data variables.product.prodname_copilot_short %} subscribers on annual {% data variables.copilot.copilot_pro_short %} and {% data variables.copilot.copilot_pro_plus_short %} plans. The retirement of {% data variables.copilot.claude_haiku_45 %} does not apply to these subscribers.

## Next steps

* To get up and running with {% data variables.product.prodname_copilot_short %}, see [AUTOTITLE](/copilot/get-started/quickstart-for-using-github-copilot-on-github-com) and [AUTOTITLE](/copilot/get-started/quickstart-for-using-github-copilot-in-your-ide) .
* To configure which models are available to you, see [AUTOTITLE](/copilot/how-tos/copilot-on-github/set-up-copilot/configure-access-to-ai-models).
* To learn more about Responsible Use and Responsible AI, see [{% data variables.product.prodname_copilot_short %} Trust Center](https://copilot.github.trust.page/) and [AUTOTITLE](/copilot/responsible-use).
