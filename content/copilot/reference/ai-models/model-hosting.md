---
title: Hosting of models for GitHub Copilot
shortTitle: Model hosting
allowTitleToDifferFromFilename: true
intro: 'Learn how different AI models are hosted for {% data variables.product.prodname_copilot %}.'
versions:
  feature: copilot
category:
  - Learn about Copilot
redirect_from:
  - /copilot/reference/ai-models/how-copilot-serves-ai-models
contentType: reference
---

{% data variables.product.prodname_copilot %} can use a variety of AI models. This article explains how these models are hosted and served.

## OpenAI models

Used for:

* {% data variables.copilot.gpt_53_codex %}
* {% data variables.copilot.gpt_54_nano %}
* {% data variables.copilot.gpt_56_luna %}
* {% data variables.copilot.gpt_56_sol %}
* {% data variables.copilot.gpt_6_astra %}
* {% data variables.copilot.gpt_6_luna %}
* {% data variables.copilot.gpt_6_sol %}
* {% data variables.copilot.gpt_61_sol %}
* {% data variables.copilot.gpt_61_terra %}
* {% data variables.copilot.gpt_62_astra %}
* {% data variables.copilot.gpt_62_sol %}
* {% data variables.copilot.gpt_63_astra %}

These models are hosted by OpenAI and {% data variables.product.github %}'s Azure infrastructure.

OpenAI makes the [following data commitment](https://openai.com/enterprise-privacy/): _We [OpenAI] do not train models on customer business data_. Data processing follows OpenAI's enterprise privacy comments.

{% data variables.product.github %} maintains a [zero data retention agreement](https://platform.openai.com/docs/guides/your-data) with OpenAI.

All input requests and output responses processed by {% data variables.product.prodname_copilot %}'s models continue to pass through GitHub Copilot's, content filtering systems. These filters include checks for public code matches (when applied) as well as mechanisms to detect and block harmful or offensive content.

## Anthropic models

Used for:

* {% data variables.copilot.claude_haiku_45 %}
* {% data variables.copilot.claude_haiku_55 %}
* {% data variables.copilot.claude_sonnet_46 %}
* {% data variables.copilot.claude_sonnet_5 %}
* {% data variables.copilot.claude_sonnet_55 %}
* {% data variables.copilot.claude_sonnet_56 %}
* {% data variables.copilot.claude_opus_48 %}
* {% data variables.copilot.claude_opus_55 %}
* {% data variables.copilot.claude_opus_56 %}
* {% data variables.copilot.claude_fable_51 %}
* {% data variables.copilot.claude_fable_52 %}

> [!WARNING]
> When {% data variables.copilot.claude_fable_51 %} or {% data variables.copilot.claude_fable_52 %} is used, Anthropic retains data, including prompts and outputs, by default to operate safety classifiers that detect harmful use.
>
> Customers can request to use {% data variables.copilot.claude_fable_51 %} or {% data variables.copilot.claude_fable_52 %} with zero data retention (ZDR) through the end of 2026 under a time-bound exemption while Anthropic rolls out Enterprise Frontier Safeguards (EFS). After that point, continued use of these models would require EFS, which will enable eligible customers to keep their data under their own control while also enabling automated safety monitoring. For an enterprise that has been approved and configured for this type of access, {% data variables.copilot.claude_fable_51 %} and {% data variables.copilot.claude_fable_52 %} requests will use the ZDR endpoint through the end of 2026 when the models are enabled.
>
> To learn whether your enterprise is eligible and request access, contact your {% data variables.product.github %} account team.
>
> Approval for access does not automatically enable {% data variables.copilot.claude_fable_51 %} or {% data variables.copilot.claude_fable_52 %}. An enterprise or organization administrator must still enable each model before users can access it. Other Claude models, except for {% data variables.copilot.claude_fable_51 %}, {% data variables.copilot.claude_fable_52 %}, and {% data variables.copilot.claude_opus_56 %}, continue to operate under ZDR.
>
> Customers who enable a Fable model with ZDR agree to use this model only for internal operations, including to develop and evaluate products for their own customers. They may not make the model endpoints or outputs available externally.

> [!WARNING]
> When {% data variables.copilot.claude_opus_56 %} is used, Anthropic retains data, including prompts and outputs, by default to operate safety classifiers that detect harmful use. Certain eligible {% data variables.copilot.copilot_business_short %} and {% data variables.copilot.copilot_enterprise_short %} customers may be approved for zero data retention (ZDR) access. To learn whether your organization qualifies, contact your {% data variables.product.github %} account team. {% data variables.contact.github_support %} cannot determine eligibility or enable access. Customers who use {% data variables.copilot.claude_opus_56 %} with ZDR agree to use it only for internal operations, including to develop and evaluate products for their own customers. They may not make the model endpoints or outputs available externally.

These models are hosted by Amazon Web Services, Anthropic PBC, and Google Cloud Platform. {% data variables.product.github %} has provider agreements in place to ensure data is not used for training. Additional details for each provider are included below:

* Amazon Bedrock: Amazon makes the [following data commitments](https://docs.aws.amazon.com/bedrock/latest/userguide/data-protection.html): _Amazon Bedrock doesn't store or log your prompts and completions. Amazon Bedrock doesn't use your prompts and completions to train any AWS models and doesn't distribute them to third parties_.
<!-- markdownlint-disable GHD046 -->
* Anthropic PBC: {% data variables.product.github %} maintains a [zero data retention agreement](https://privacy.anthropic.com/en/articles/8956058-i-have-a-zero-retention-agreement-with-anthropic-what-products-does-it-apply-to) with Anthropic for generally available Anthropic features in {% data variables.product.prodname_copilot %}. {% data variables.copilot.claude_fable_51 %} and {% data variables.copilot.claude_fable_52 %} are not covered by this agreement by default. Enterprises that meet eligibility requirements can use {% data variables.copilot.claude_fable_51 %} and {% data variables.copilot.claude_fable_52 %} with zero data retention through the end of 2026 under a separate time-bound exemption; contact your account manager to learn more. {% data variables.copilot.claude_opus_56 %} is also not covered by this agreement by default. Certain eligible {% data variables.copilot.copilot_business_short %} and {% data variables.copilot.copilot_enterprise_short %} customers may be approved for zero data retention access to {% data variables.copilot.claude_opus_56 %}. Some Anthropic features in beta or {% data variables.release-phases.public_preview %}—including tool search via the Messages API—are also not covered by this agreement. For these features, data may be retained by Anthropic in accordance with [Anthropic's ZDR documentation](https://platform.claude.com/docs/en/build-with-claude/zero-data-retention). {% data variables.product.github %} will update this page as ZDR coverage changes.
<!-- markdownlint-enable GHD046 -->
* Google Cloud: [Google commits to not training on {% data variables.product.github %} data as part of their service terms](https://cloud.google.com/vertex-ai/generative-ai/docs/data-governance). {% data variables.product.github %} is additionally not subject to prompt logging for abuse monitoring.

To provide better service quality and reduce latency, {% data variables.product.github %} uses [prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching). You can read more about prompt caching on [Anthropic PBC](https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching), [Amazon Bedrock](https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-caching.html), and [Google Cloud](https://cloud.google.com/vertex-ai/generative-ai/docs/partner-models/claude-prompt-caching).

When using {% data variables.copilot.claude %}, input prompts and output completions continue to run through {% data variables.product.prodname_copilot %}'s content filters for public code matching, when applied, along with those for harmful or offensive content.

## Google models

Used for:

* {% data variables.copilot.gemini_4_carbon %}
* {% data variables.copilot.gemini_4_hydrogen %}
* {% data variables.copilot.gemini_helium %}
* {% data variables.copilot.gemini_4_neon %}

{% data variables.product.prodname_copilot %} uses {% data variables.copilot.gemini %} models hosted on Google Cloud Platform (GCP). When using {% data variables.copilot.gemini %} models, prompts and metadata are sent to GCP, which makes the [following data commitment](https://cloud.google.com/vertex-ai/generative-ai/docs/data-governance): _{% data variables.copilot.gemini %} doesn't use your prompts, or its responses, as data to train its models._

To provide better service quality and reduce latency, {% data variables.product.github %} uses [Google's Durable Caching](https://docs.cloud.google.com/gemini-enterprise-agent-platform/resources/zero-data-retention#durable-data-caching). Cached data is encrypted and held for up to 24 hours. Cached data is never used to train or fine-tune models.

When using {% data variables.copilot.gemini %} models, input prompts and output completions continue to run through {% data variables.product.prodname_copilot %}'s content filters for public code matching, when applied, along with those for harmful or offensive content.

## xAI models

Used for:

* {% data variables.copilot.grok_45 %}
* {% data variables.copilot.grok_47 %}

These models are hosted on xAI. xAI operates these models in {% data variables.product.prodname_copilot %} under a zero data retention API policy. This means xAI commits that user content (both inputs sent to the model and outputs generated by the model):

Will **not** be:
* Logged for any purpose, including human review
* Saved to disk or retained in any form, including as metadata
* Accessible by xAI personnel
* Used for model training

Will **only**:
* Exist temporarily in RAM for the minimum time required to process and respond to each request
* Be immediately deleted from memory once the response is delivered

When using xAI, input prompts and output completions continue to run through {% data variables.product.prodname_copilot %}'s content filters for public code matching, when applied, along with those for harmful or offensive content.

## Microsoft models

Used for:

* {% data variables.copilot.mai_code_2 %}
* {% data variables.copilot.mai_code_2_flash %}


These models are first-party Microsoft models hosted on Azure in {% data variables.product.github %}'s tenant.

{% data variables.copilot.mai_code_1_1_flash %} can also be hosted locally on a user's own machine, if the GPU and memory requirements are met. See [AUTOTITLE](/copilot/how-tos/github-copilot-app/add-llm-models#installing-a-local-model-from-the-model-picker) and [AUTOTITLE](/copilot/how-tos/copilot-cli/customize-copilot/add-llm-models#installing-a-local-model-from-the-model-picker).

{% data variables.product.github %} does not use {% data variables.copilot.copilot_business_short %} or {% data variables.copilot.copilot_enterprise_short %} customer data to train AI models.

When these models are cloud hosted, {% data variables.product.github %} may use {% data variables.product.prodname_copilot_short %} interaction data for individual subscribers—that is, users on {% data variables.copilot.copilot_free_short %}, {% data variables.copilot.copilot_pro_short %}, {% data variables.copilot.copilot_pro_plus_short %}, and {% data variables.copilot.copilot_max_short %} plans—to train and improve AI models, in accordance with our [AUTOTITLE](/free-pro-team@latest/site-policy/privacy-policies/github-general-privacy-statement) and applicable user settings. This may include prompts (inputs), suggestions (outputs), and code snippets generated during {% data variables.product.prodname_copilot_short %} sessions.{% ifversion fpt %} Individual subscribers can opt out of having their data used for AI model training. To manage this setting, see [AUTOTITLE](/copilot/how-tos/manage-your-account/manage-policies#model-training-and-improvements).{% endif %}

When cloud hosted, these models are served on Microsoft Azure AI Foundry within {% data variables.product.github %}'s tenant and are subject to {% data variables.product.github %}'s data handling configuration for that deployment. For details about how data is processed, retained, and secured for models served on Azure AI Foundry, see [Data, privacy, and security for Foundry Models sold by Azure](https://learn.microsoft.com/en-us/azure/foundry/responsible-ai/openai/data-privacy?tabs=azure-portal) in the Microsoft documentation.

When these models are cloud hosted, input prompts and output completions continue to run through {% data variables.product.prodname_copilot %}'s content filters for public code matching, when applied, along with those for harmful or offensive content. When {% data variables.copilot.mai_code_1_1_flash %} is locally hosted, the model may not use the same safety filters as {% data variables.product.github %} -provided models and may be more susceptible to malicious instructions, especially when actions are automatically approved.

## Open-weight models

Open-weight models have publicly available weights. {% data reusables.copilot.open-weight-model-hosting %}

### Moonshot AI models

Used for:

* {% data variables.copilot.kimi_k31_pro %}

{% data variables.copilot.kimi_k31_pro %} was developed by Moonshot AI. It is an open-weight model that may be less aligned than other {% data variables.product.prodname_copilot_short %} models, with an elevated risk of geographic bias. Before you enable the model, review the [{% data variables.copilot.kimi_k31_pro %} model card](https://huggingface.co/moonshotai/Kimi-K3.1-Pro), and run your own evaluations.

{% data variables.copilot.kimi_k31_pro %} is hosted by {% data variables.product.github %} on Fireworks AI.

{% data variables.product.github %} does not use {% data variables.copilot.copilot_business_short %} or {% data variables.copilot.copilot_enterprise_short %} customer data to train AI models. For individual subscribers—{% data variables.copilot.copilot_free_short %}, {% data variables.copilot.copilot_pro_short %}, {% data variables.copilot.copilot_pro_plus_short %}, and {% data variables.copilot.copilot_max_short %} users—{% data variables.product.github %} may use {% data variables.product.prodname_copilot_short %} interaction data, including prompts (inputs), suggestions (outputs), and code snippets generated during {% data variables.product.prodname_copilot_short %} sessions to train and improve AI models, in accordance with our [AUTOTITLE](/free-pro-team@latest/site-policy/privacy-policies/github-general-privacy-statement) and applicable user settings. Individual subscribers can opt out of having their data used for AI model training. To manage this setting, see [AUTOTITLE](/copilot/how-tos/manage-your-account/manage-policies#model-training-and-improvements).

When using {% data variables.copilot.kimi_k31_pro %}, input prompts and output completions continue to run through {% data variables.product.prodname_copilot %}'s content filters.

## Inline suggestions

Inline suggestions, including ghost text and next edit suggestions, are powered by models hosted on Azure for {% data variables.copilot.copilot_business_short %} and {% data variables.copilot.copilot_enterprise_short %} plans. {% data variables.copilot.copilot_free_short %} and {% data variables.copilot.copilot_student_short %} user models are hosted on Fireworks AI.
