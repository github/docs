---
title: 'Rewrite a large app in a new language with AI'
shortTitle: Modernize legacy code
intro: 'Set up two {% data variables.product.prodname_copilot_short %} {% data variables.copilot.copilot_automations %} that rewrite your app in a new language one small, tested piece at a time.'
versions:
  feature: copilot
contentType: tutorials
category:
  - Modernize applications
allowTitleToDifferFromFilename: true
---

Modernizing a codebase can mean rewriting an app from one programming language or technology stack to another. A rewrite like that is tedious and often stalls because the team still has features to ship. In this tutorial, you build a pair of {% data variables.product.prodname_copilot %} {% data variables.copilot.copilot_automations %} that rewrite your app in a new language one small, tested piece at a time. The rewrite makes steady progress in the background while your team keeps shipping, and you only review the results.

Once a day, the first automation reads a plan file in your repository, rewrites the next piece, and opens a pull request labeled `rewrite`. That label starts the second one, which compares the new code with the old code and posts what it finds. Your existing {% data variables.product.prodname_actions %} tests run on every pull request, and a **ruleset** on your main branch makes sure nothing merges until those tests pass. A person reviews and merges each piece, and the next day the loop picks up the next one.

![Diagram of two Copilot automations that rewrite one piece a day and check it while your tests run, then a person reviews and merges.](/assets/images/help/copilot/automations/modernize-legacy-code-architecture.svg)

## Prerequisites

* A private or internal {% data variables.product.prodname_dotcom %} repository that holds your app's code. {% data variables.copilot.copilot_automations_cap %} aren't available in public repositories. To use rulesets on a private repository, you need {% data variables.product.prodname_pro %}, {% data variables.product.prodname_team %}, or {% data variables.product.prodname_enterprise %}.
* Any paid {% data variables.product.prodname_copilot_short %} plan ({% data variables.copilot.copilot_automations %} aren't in {% data variables.copilot.copilot_free_short %}).
* {% data variables.copilot.copilot_cloud_agent %} and {% data variables.copilot.copilot_automations %} enabled for the repository. If they're off, ask an organization owner to turn them on. See [AUTOTITLE](/copilot/how-tos/administer-copilot/manage-for-organization/add-copilot-cloud-agent).
* Admin access to the repository, so you can change its rules and settings.
* End-to-end test coverage for your app.

For more information about how {% data variables.copilot.copilot_automations %} work, see [AUTOTITLE](/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/about-automations).

## Step 1: Set up the repository and the plan

Every automation run starts from scratch, so the repository needs two things first: the new language's tools, and a plan file that says what to rewrite and how.

Create a file named `REWRITE_PLAN.md` at the root of the repository, and paste in these rules. Replace `<old language>` and `<new language>` with your own. Commit the file straight to the main branch.

```markdown
# Rewrite plan: <old language> to <new language>

## Rules

- Goal: 100% of this app in <new language>, with nothing left running in <old language>.
- Translate first, redesign later. Keep behavior, APIs, and algorithms the same. Don't mix in unrelated fixes.
- Rewrite only the assigned piece. Replace the old implementation with a thin wrapper that calls the new code, and delete the old implementation in the same pull request.
- Check off the piece in this file in the same pull request.
- Keep the existing end-to-end tests running against the new code. Never change, delete, skip, or weaken them without explicit permission from a person.
- Never update snapshots, raise baselines, or add labels that bypass checks to make a rewrite pass.
- If main changes old code that this pull request replaces, carry that change into the new code. Don't restore deleted old code or drop incoming behavior to resolve a conflict.
- Run the focused checks for the piece and leave full test suites to CI. Report any checks you didn't run. Never approve or merge.
```

Next, have {% data variables.product.prodname_copilot_short %} split the app into pieces and add the new language's tools. Open the repository's **Agents** tab, start a new task in **Autopilot**, turn on **{% data variables.copilot.copilot_fusion_short %}**, set **Effort level** to **Standard**, and paste this prompt:

```markdown
We are rewriting this app into a new language, one small piece at a time. Read the Rules in REWRITE_PLAN.md. Don't rewrite any app code yet.

1. Read the codebase. Under the Rules in REWRITE_PLAN.md, add a "Pieces" checklist of small pieces to rewrite. Put pure-logic helpers with no I/O or shared state first, then each piece only after everything it depends on, and startup and orchestration code last. Keep each piece to a handful of files. Mark pieces that are too big or too connected for one run as "(person-led)". Under each piece, list its files, what it depends on, what it does, and which end-to-end tests cover it.
2. Add the new language's toolchain, build, lint, and unit tests next to the existing code, and wire them into the existing build so CI builds and checks them on every pull request. Decide how the old code will call the new code while both run side by side, and where the new code's build output goes and how the app loads it.
3. Add three lines to the end of the Rules: "Focused checks:" with the commands that type-check, lint, test, and build the new code, "Bridge:" with how the old code calls the new code, and "Build output:" with where the build output goes and how the app loads it. Don't change the other rules or the end-to-end tests.
4. Open a pull request.
```

Review the pull request. Check the pieces and the three new lines at the end of the Rules, and fix anything that's wrong about your app, because the automations trust them. The automations skip pieces marked person-led, so a person does those with {% data variables.product.prodname_copilot_short %} in the {% data variables.copilot.github_copilot_app_short %}. Then merge it.

Last, create the `rewrite` label:

1. In your repository, go to **Issues** > **Labels**.
1. Click **New label**.
1. Enter the label name, then click **Create label**.

## Step 2: Protect your main branch

Create a ruleset to make sure that your end-to-end tests pass before any of the rewrite pieces are merged.

1. Go to **Settings** > **Rules** > **Rulesets** > **New ruleset** > **New branch ruleset**.
1. Name it **Protect main**. Set **Enforcement status** to **Active**. Under **Target branches**, select **Add target** > **Include default branch**.
1. Turn on:
   * **Require a pull request before merging**. Set **Required approvals** to **1** only if a teammate other than you reviews the pieces. Your own approval doesn't count on pull requests from automations you set up, so if you work alone, set it to **0**. A person still merges every piece, and the automations can't merge.
   * **Require status checks to pass**, and add your end-to-end test job, so a piece can't merge until it passes.
   * **Block force pushes**.
1. Select **Create**. For more information about rulesets, see [AUTOTITLE](/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository).

By default, a person with write access must approve each workflow run on a pull request that {% data variables.product.prodname_copilot_short %} opens, so your tests won't start on their own. To let them start without approval:

1. Go to **Settings** > **Copilot** > **Cloud**.
1. Under **Policies**, turn off **Require approval for workflow runs**.
1. Turn off **Require approval for workflows on automation pull requests**.

> [!WARNING]
> {% data reusables.copilot.automations.workflow-approval-warning %}

If you prefer to keep these policies on, select **Approve and run workflows** on each rewrite pull request instead. Read the changes before you approve, because the workflows run the code in the pull request.

## Step 3: Create the "Rewrite next piece" automation

Once a day, this agent picks the next piece in the plan, rewrites it, deletes the old code, and opens a pull request.

Each automation below uses the **Shared** type. A shared automation acts as {% data variables.product.prodname_copilot_short %} instead of as you, and its AI credits are charged to the repository owner.

{% data reusables.copilot.cloud-agent.create-automation-manually %}

1. Name it **Rewrite next piece**.

1. Set **Type** to **Shared**.

1. Under **Triggers**, select **Choose a trigger** > **Schedule** and configure it:

   * Set **Runs** to **Daily**. Pick a time when your team isn't working, so the pull request is waiting in the morning.
   * Set **Configured tools can change** to **Anything in this repository**. This automation opens pull requests.

1. In **Prompt**, paste:

   ```markdown
   You rewrite this app into the new language one small piece at a time. Follow the Rules section at the top of REWRITE_PLAN.md.

   1. Search pull requests for `is:pr is:open label:rewrite`. If any exist, stop. Only one piece is in progress at a time.
   2. Search issues for `is:issue is:open label:rewrite` and read each one with its comments. If one has no reply from a person yet, stop. If a person replied, follow their decision and add it to the Rules in REWRITE_PLAN.md in this run's pull request.
   3. Read REWRITE_PLAN.md. Pick the first unchecked piece that isn't marked person-led and whose dependencies are all checked off. If there is none, stop.
   4. If the piece's files, dependencies, or expected behavior are unclear, or it's too big for one run, open an issue labeled rewrite that asks a person to reply with a decision, and stop. Don't open a partial rewrite.
   5. Rewrite only that piece. Replace the old code with a thin wrapper that calls the new code, delete the old code, and check off the piece in REWRITE_PLAN.md. Don't change the end-to-end tests.
   6. Run the focused checks for the piece.
   7. Open a pull request and add the rewrite label to it. If you used a decision from an issue, put "Fixes #<issue number>" in a commit message, so merging the pull request closes the issue.

   Never approve or merge.
   ```

1. In the model picker at the bottom of the **Prompt** box, select **{% data variables.copilot.copilot_fusion_short %}**, then under **Optimized for**, select **High**.

1. Under **Tools**, select **Choose a tool**, then select the following:

   * **Pull Requests**: **Search PRs** and **Create PR**.
   * **Issues**: **Search issues**, **Read issue**, **Create issue**, and **Update issue or PR labels**.

   Don't select **Merge PR** under **Pull Requests**.

1. Under **AI credit limits**, set **Per run** to 100 and **Daily** to 200. Adjust them once you see what a typical piece costs.

1. Select **Create automation**.

## Step 4: Create the "Check it matches" automation

A second agent compares the new code with the old code, so the agent that wrote it isn't grading its own work. It posts what it finds as a comment for the person who reviews the pull request.

{% data reusables.copilot.cloud-agent.create-automation-manually %}

1. Name it **Check it matches**.

1. Set **Type** to **Shared**.

1. Under **Triggers**, add **Pull request labeled** and configure it:

   * Open **More options**, select **Add added label**, and choose `rewrite`.
   * In **Query**, enter `is:open`.
   * Select **Include activity from Copilot in the cloud, including automations**, so pull requests from the "Rewrite next piece" automation start it.
   * Keep **Configured tools can change** set to **Only this pull request**.

1. In **Prompt**, paste:

   ```markdown
   Review only the pull request that started this run. It rewrites one piece of the app into the new language. Read the Rules section at the top of REWRITE_PLAN.md first.

   Compare the new code line by line with the old code it replaces on the main branch. Check APIs, number types, empty values, errors, time zones, I/O, callbacks, cancellation, state ownership, and ordering. Flag lost features, old code left behind beyond thin wrappers, any end-to-end test that was changed or removed, anything that breaks the rules, and any snapshot, baseline, or bypass label that hides a problem.

   Post your findings as one comment on the pull request, with file locations and the behavior at risk. If you find nothing, say so in one line. Leave uncertain cases for a person. Never change code, tests, labels, or branches, and never approve or merge.
   ```

1. In the model picker at the bottom of the **Prompt** box, select **{% data variables.copilot.copilot_fusion_short %}**, then under **Optimized for**, select **High**.

1. Under **Tools**, select **Choose a tool**, then select the following:

   * **Pull Requests**: **Read PR**.
   * **Issues**: **Add PR or issue comment**.
   * **Repos**: **Get file** and **Search code**.

   The tools are the limit on what the agent can do, so this agent can't change code.

1. Under **AI credit limits**, set **Per run** to 30 and **Daily** to 60, then select **Create automation**.

## Step 5: Run the automations

1. Open the "Rewrite next piece" automation and select **Run now**.
1. In **Choose trigger event**, keep **Trigger** set to **Schedule** and select **Run now**.
1. Wait for the run to appear in the sessions list.
1. Watch for the draft pull request. It opens labeled `rewrite`, your tests run on it, and the "Check it matches" automation posts its findings.
1. Review and merge:
   * Read the findings and decide which ones are real.
   * When the tests pass and you're happy with the code, select **Ready for review**, then merge.
   * Wait for the next daily run to pick the next piece. Don't select **Run now** right after you merge, because the run may start from the old main branch and redo the same piece.

If a piece needs a decision, the "Rewrite next piece" automation opens an issue labeled `rewrite` instead of a pull request, and waits.

* To answer, reply in the issue. The next run adds your answer to the **Rules** in `REWRITE_PLAN.md`, rewrites the piece, and closes the issue when you merge its pull request.
* If a piece is too big, split it in `REWRITE_PLAN.md`.
* If a mistake repeats, add a rule there so every future run learns from it.

The automations keep running until you turn them off. The "Rewrite next piece" automation won't start a new piece while one is still open, so unmerged work doesn't pile up. Watch the first few pieces closely before you let the loop run on its own.

To stop the automations:

1. Go to **Agents** > **Automations**.
1. Open each automation and switch **Enabled** off.

## Next steps

* To learn how to create and test an automation, see [AUTOTITLE](/copilot/how-tos/use-copilot-agents/cloud-agent/create-automations).
* To see another set of automations that work together, see [AUTOTITLE](/copilot/tutorials/automate-workflows/test-and-fix-your-app).
