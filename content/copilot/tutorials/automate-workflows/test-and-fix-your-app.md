---
title: 'Let AI test your web app and fix what it finds'
shortTitle: Test and fix your app
intro: 'Use {% data variables.product.prodname_copilot_short %} {% data variables.copilot.copilot_automations %} to continuously test your web app, reproduce problems, and merge verified fixes.'
versions:
  feature: copilot
contentType: tutorials
category:
  - Improve quality and maintainability
allowTitleToDifferFromFilename: true
---

The surest way to find bugs in a web app is to use it the way a real user would, but doing that by hand takes time most teams don't have. In this tutorial, you build a chain of six {% data variables.product.prodname_copilot %} {% data variables.copilot.copilot_automations %} that does it for you. One automation clicks through your web app in a browser and files an issue for every problem it finds. The others confirm each report, write a fix, test it, handle review feedback, and merge it. Instead of triaging and fixing each bug yourself, you step in only when an agent flags a problem.

The automations hand work to each other by filing an issue, opening a pull request, or adding a label. {% data variables.copilot.copilot_code-review_short %} reviews every pull request, and a ruleset on your main branch blocks merging until {% data variables.product.prodname_copilot_short %} has reviewed it and every comment is resolved.

![Six Copilot automations find, confirm, fix, test, review, and merge app problems.](/assets/images/help/copilot/automations/test-and-fix-your-app-architecture.svg)

## Prerequisites

* A private or internal {% data variables.product.prodname_dotcom %} repository that holds your web app's code. {% data variables.copilot.copilot_automations_cap %} aren't available in public repositories.
* Any paid {% data variables.product.prodname_copilot_short %} plan ({% data variables.copilot.copilot_automations %} aren't in {% data variables.copilot.copilot_free_short %}).
* {% data variables.copilot.copilot_cloud_agent %} and {% data variables.copilot.copilot_automations %} enabled for the repository. If they're off, ask an organization owner to turn them on. See [AUTOTITLE](/copilot/how-tos/administer-copilot/manage-for-organization/add-copilot-cloud-agent).
* Admin access to the repository, so you can change its rules and settings.
* A README that explains how to install and start the app. The automations read it to learn how to run your app.

For more information about how {% data variables.copilot.copilot_automations %} work, see [AUTOTITLE](/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/about-automations).

## Step 1: Add labels

The automations use labels to sort issues and to signal the next step. `bug` and `enhancement` are already in most repositories. Create the five that are new:

* `dogfood`: The "Find problems" automation adds this to every problem it finds. It starts the "Check the report" automation.
* `ready-to-fix`: The "Check the report" automation adds this after it confirms the problem is real. It starts the fix.
* `fix-tested`: The "Test the fix" automation adds this to a pull request when the fix works.
* `review-done`: The "Fix review comments" automation adds this when {% data variables.product.prodname_copilot_short %}'s review has nothing left to fix. The merge starts once a pull request has both this label and `fix-tested`.
* `needs-person`: Any agent adds this when it gives up, like when a test fails. The merge step skips pull requests with this label.

To create each label:

1. In your repository, go to **Issues** > **Labels**.
1. Click **New label**.
1. Enter the label name, then click **Create label**.

## Step 2: Protect your main branch

Three of these automations change code or merge it, and no person is watching when they run. To keep that safe, create a ruleset. {% data variables.product.prodname_dotcom %} enforces it, so a fix can't reach `main` unless:

* It came through a pull request.
* {% data variables.product.prodname_copilot_short %} reviewed it.
* Every review comment was resolved.

1. Go to **Settings** > **Rules** > **Rulesets** > **New ruleset** > **New branch ruleset**.
1. Name it **Protect main**. Set **Enforcement status** to **Active**. Under **Target branches**, select **Add target** > **Include default branch**.
1. Turn on:
   * **Require a pull request before merging**, with **Required approvals** set to **0**. Every change has to be proposed first, but no person needs to sign off.
   * **Require conversation resolution before merging**, so every review comment must be resolved first.
   * **Automatically request {% data variables.copilot.copilot_code-review_short %}**, with **Review new pushes** turned on, so {% data variables.product.prodname_copilot_short %} reviews each fix and each update to it.
   * **Block force pushes**.
1. Select **Create**.

By default, fixes merge without a person reading them, so review merged fixes regularly. If you want a person to have the final say, set **Required approvals** to **1**. Then:

* The agents do everything up to the last step, but the "Merge if ready" automation can't merge on its own.
* Someone other than you must approve each fix. Pull requests from your personal automation count as yours, and you can't approve them.

If your repository has automated tests, add your test job to the ruleset with **Require status checks to pass**. {% data variables.product.prodname_actions %} must then run on the pull requests that {% data variables.product.prodname_copilot_short %} opens.

By default, a person with write access must approve each workflow run on those pull requests, so the tests never start and the ruleset blocks every merge. To let the tests start on their own:

1. Go to **Settings** > **Copilot** > **Cloud**.
1. Under **Policies**, turn off **Require approval for workflow runs**.
1. Turn off **Require approval for workflows on automation pull requests**.

> [!WARNING]
> {% data reusables.copilot.automations.workflow-approval-warning %}

## Step 3: Create the "Find problems" automation

This agent uses the web app like a real person and reports what's wrong.

Five of the six automations use the **Shared** type, and the "Open a fix PR" automation in Step 5 uses **Personal**. A shared automation acts as {% data variables.product.prodname_copilot_short %} instead of as you, and its AI credits are charged to the repository owner. The model picker at the bottom of the **Prompt** box defaults to **{% data variables.copilot.copilot_fusion_short %}** with **Standard** selected, which works for every automation here.

{% data reusables.copilot.cloud-agent.create-automation-manually %}

1. Name it **Find problems**.

1. Set **Type** to **Shared**.

1. Under **Triggers**, select **Choose a trigger** > **Schedule**, and keep **Runs: Hourly**.

1. In **Prompt**, paste:

   ```markdown
   You test this web app like a real person and report problems as GitHub issues. Never change code, open pull requests, or merge.

   1. If 5 or more open issues are labeled ready-to-fix, don't file anything this run. Stop.
   2. Check out main. Install and start the app by following the README. Never use real accounts or production.
   3. Pick one part of the app that existing dogfood issues cover the least. Use it in a headless browser with Playwright like a real person would, and take screenshots.
   4. Report up to 5 problems or ideas for improvement. Right before you file each one, search open AND closed issues for the same symptom, using words for what you saw, not just your planned title. If an open issue matches, don't file it; comment on it only if you have new evidence. If a closed issue matches but the problem is back, file a new issue that links to the closed one.
   5. Each issue needs a short title, the steps to make it happen, what you expected, what actually happened, the commit SHA, and screenshots. Label it dogfood plus bug or enhancement.
   6. If the app won't start, file one dogfood + bug issue with the error, unless one is already open.
   ```

1. Under **Tools**, select **Choose a tool**, then select the following:

   * **Pull Requests**: **List PRs**.
   * **Issues**: **Read issue**, **List issues**, **Search issues**, **Create issue**, **Update issue or PR labels**, **Add PR or issue comment**, and **Upload attachment**.
   * **Labels**: **List labels**.
   * **Repos**: **Get file**, **Search code**, and **List commits**.

   The tools are the limit on what the agent can do, so this agent can't change code.

1. Under **AI credit limits**, set a **Daily** limit. The form recommends one so repeated runs can't use unlimited credits. Start with a number that fits your budget, then adjust it after you see a day of runs. **Per run** can't be lower than 30.

1. Select **Create automation**.

## Step 4: Create the "Check the report" automation

This agent makes sure the problem that the dogfood agent found is real and can be replicated before anyone starts working on it.

{% data reusables.copilot.cloud-agent.create-automation-manually %}

1. Name it **Check the report**.

1. Set **Type** to **Shared**.

1. Under **Triggers**, add **Issue labeled** and configure it:

   * Select **Include activity from Copilot in the cloud, including automations**, so issues filed by the "Find problems" automation start this one.
   * Keep **Configured tools can change** set to **Only this issue**.
   * Open **More options**, select **Add added label**, and choose `dogfood`.

1. In **Prompt**, paste:

   ```markdown
   Check the issue that started this run. If it is closed or already labeled ready-to-fix, stop without doing anything.

   Search open and closed issues and open pull requests for the same problem. On the latest main, install and start the app by following the README, and try to make the problem happen.

   Comment once on the issue with the commit SHA, what you did, and what you saw.

   Add the ready-to-fix label only if the problem is real, worth fixing, safe to fix, and not a duplicate or already being fixed. Otherwise explain why in your comment.

   Never change code or label other issues.
   ```

1. Under **Tools**, select **Choose a tool**, then select the following:

   * **Pull Requests**: **Search PRs**.
   * **Issues**: **Read issue**, **Search issues**, **Add PR or issue comment**, and **Update issue or PR labels**.
   * **Repos**: **Get file** and **Search code**.

1. Set an **AI credit limit** as in Step 3, then select **Create automation**.

## Step 5: Create the "Open a fix PR" automation

This agent writes the code change and proposes it as a pull request.

{% data reusables.copilot.cloud-agent.create-automation-manually %}

1. Name it **Open a fix PR**.

1. Set **Type** to **Personal**. {% data variables.copilot.copilot_code-review_short %} doesn't review a pull request that {% data variables.product.prodname_copilot_short %} itself marks as ready for review, so this automation runs as you. The trade-offs are that its AI credits are charged to you, it stops if you leave the repository, and its pull requests are attributed to you.

1. Under **Triggers**, add **Issue labeled** and configure it:

   * Select **Include activity from Copilot in the cloud, including automations**.
   * Set **Configured tools can change** to **Anything in this repository**. This automation creates a branch and a pull request.
   * Open **More options**, select **Add added label**, and choose `ready-to-fix`.

1. In **Prompt**, paste:

   ```markdown
   Fix only the issue that started this run, and only if it is still open and labeled ready-to-fix. First look for an open pull request that already fixes it. If one exists, stop.

   1. On the latest main, make the problem happen. Make the smallest code change that fixes it, and check that the problem is gone.
   2. Commit and push only to the branch you were given. Put "Fixes #<issue number>" in every commit message.
   3. As soon as the fix works, open the pull request yourself. Don't wait for the end of your run. Include "Fixes #<issue number>" and before-and-after evidence in the description.
   4. Right after that, mark it ready for review (not a draft), so code review and testing can start. If the fix doesn't work, leave it as a draft and say why.
   5. Your final summary replaces the pull request description when your run ends, so it must also include the line "Fixes #<issue number>".

   Never merge.
   ```

1. Set an **AI credit limit** as in Step 3, then select **Create automation**.

## Step 6: Create the "Test the fix" automation

A second agent checks the fix on its own, so the agent that wrote it isn't grading its own work. When the fix works, it adds the `fix-tested` label.

{% data reusables.copilot.cloud-agent.create-automation-manually %}

1. Name it **Test the fix**.

1. Set **Type** to **Shared**.
1. Under **Triggers**, add **Pull request opened**, **Pull request ready for review**, and **Pull request synchronized** (new commits were pushed). Configure each one:

   * Select **Include activity from Copilot in the cloud, including automations**.
   * Keep **Configured tools can change** set to **Only this pull request**.
   * Leave **Pull request query** empty. In our tests, a query of `author:app/copilot-swe-agent` stopped it from starting at all. The prompt skips pull requests that aren't fixes.
1. In **Prompt**, paste:

   ```markdown
   Test this pull request only if it says "Fixes #N" for an open issue labeled ready-to-fix. Otherwise stop.

   1. Remove the fix-tested and review-done labels. New commits need a new test.
   2. If you have already posted 3 test reports here, add needs-person and stop.
   3. Start the app by following the README. Follow the issue's steps on main, then on the pull request's latest commit.
   4. Comment once with the commit SHA you tested, what you saw, and screenshots.
   5. If the problem happens on main and is gone with the fix, add fix-tested. Otherwise add needs-person and say why.

   Never change code, request reviewers, or merge.
   ```

1. Under **Tools**, select **Choose a tool**, then select the following:

   * **Pull Requests**: **Read PR**.
   * **Issues**: **Read issue**, **Add PR or issue comment**, **Upload attachment**, and **Update issue or PR labels**.
   * **Repos**: **Get file**.
1. Set an **AI credit limit** as in Step 3, then select **Create automation**.

## Step 7: Create the "Fix review comments" automation

This agent fixes what {% data variables.copilot.copilot_code-review_short %} finds. When there's nothing left to fix, it adds the `review-done` label, which starts the merge.

{% data reusables.copilot.cloud-agent.create-automation-manually %}

1. Name it **Fix review comments**.

1. Set **Type** to **Shared**.
1. Under **Triggers**, add **Pull request review submitted** and configure it:

   * Select **Include activity from Copilot in the cloud, including automations**, so {% data variables.product.prodname_copilot_short %}'s reviews start it.
   * Keep **Configured tools can change** set to **Only this pull request**.
   * Open **More options** and select all review states.
   * In **Query**, enter `-is:draft -label:needs-person`.

1. In **Prompt**, paste:

   ```markdown
   You fix review comments that Copilot code review left on fix pull requests. Never merge or approve a pull request.

   1. Work only on the pull request that started this run, and only if it says "Fixes #N".
   2. Find unresolved review threads from Copilot. If there are none, add the review-done label and stop.
   3. If you already pushed 2 rounds of fixes for review comments on this pull request, add the needs-person label, comment why, and stop.
   4. For each thread: if the comment is right, make the smallest change that fixes it. If it is wrong or out of scope, don't change code.
   5. Commit and push all fixes in one commit.
   6. Reply to every thread with what you did and the new commit SHA, or why you didn't change anything. Then resolve each thread you fixed. If you rejected any thread, leave it open and add the needs-person label.
   7. Your final summary may replace the pull request description, so keep the line "Fixes #N" in it.
   ```

   After a fix is pushed, the loop starts over: {% data variables.copilot.copilot_code-review_short %} reviews the new commit, which starts this automation again, and the "Test the fix" automation tests it again. The limit in item 3 stops it after two rounds.

1. Under **Tools**, select **Choose a tool**, then select the following:

   * **Pull Requests**: **Read PR**, **Search PRs**, **Reply to PR review comment**, and **Resolve thread**.
   * **Issues**: **Read issue**, **Add PR or issue comment**, and **Update issue or PR labels**.
   * **Repos**: **Get file**, **Search code**, and **Commit and push changes**.

   Don't select **Merge PR** under **Pull Requests**.
1. Set an **AI credit limit** as in Step 3, then select **Create automation**.

## Step 8: Create the "Merge if ready" automation

This is the only automation allowed to merge, and only after every check has passed.

{% data reusables.copilot.cloud-agent.create-automation-manually %}

1. Name it **Merge if ready**.

1. Set **Type** to **Shared**.

1. Under **Triggers**, add two **Pull request labeled** triggers:

   * For the first, open **More options**, select **Add added label**, and choose `review-done`. In **Query**, enter `label:fix-tested -label:needs-person -is:draft`.
   * For the second, choose `fix-tested` and enter `label:review-done -label:needs-person -is:draft`.
   * For both, select **Include activity from Copilot in the cloud, including automations**, and keep **Configured tools can change** set to **Only this pull request**.

   The test and the review can finish in either order, so the merge starts when the second label lands.

1. In **Prompt**, paste:

   ```markdown
   You decide whether a fix pull request is safe to merge. Merge only when every check below passes. Never approve, comment, or change code.

   1. Work only on the pull request that started this run. It must say "Fixes #N" for an open issue labeled ready-to-fix.
   2. The change must only do what the issue asked, with no secrets and no changes to workflows or dependencies.
   3. Your branch rules check the review and the review threads. A review request for a person doesn't block the merge.
   4. If all checks pass: if the description doesn't say "Fixes #N", add that line to the end of it. Then squash merge it. After the merge, if issue #N is still open, close it as completed.
   5. If you don't merge, end your run with the first check that failed.
   ```

1. Under **Tools**, select **Choose a tool**, then select the following:

   * **Pull Requests**: **Read PR**, **Search PRs**, **Update PR body**, and **Merge PR**.
   * **Issues**: **Read issue** and **Update issue state**.
   * **Repos**: **Get file**.

   Don't select any tool that changes code or comments.

1. Set an **AI credit limit** as in Step 3, then select **Create automation**.

## Step 9: Group three of the automations

1. On the **Automations** page, select **Create group**. Name it **Fix pipeline**, add a short description, and select **Create group**.
1. Open the group, select **Add automation** > **Existing automation**, select **Find problems**, **Check the report**, and **Test the fix**, and add them.

Automations in a group share notes, so the agent that tests a fix can see what the agent that found the problem already tried.

## Step 10: Run the automations

1. Open the "Find problems" automation and select **Run now**.
1. In **Choose trigger event**, keep **Trigger** set to **Schedule** and select **Run now**.
1. Wait for the run to appear in the sessions list.
1. Watch the chain. You should see:
   * An issue labeled `dogfood`.
   * A comment and the `ready-to-fix` label from "Check the report".
   * A pull request from "Open a fix PR", and a review from {% data variables.product.prodname_copilot_short %}.
   * A test report and the `fix-tested` label from "Test the fix".
   * The `review-done` label, or a review fix, from "Fix review comments".
   * A merge from "Merge if ready" that closes the issue.

The automations keep running until you turn them off. "Find problems" runs hourly, and the other automations run when their triggers fire. Before you let them run unattended, check what each automation produces.

To stop the automations:

1. Go to **Agents** > **Automations**.
1. Open each automation and switch **Enabled** off.

## Next steps

* To learn how to create and test an automation, see [AUTOTITLE](/copilot/how-tos/use-copilot-agents/cloud-agent/create-automations).
* To see how automations can keep your CI fast, see [AUTOTITLE](/copilot/tutorials/automate-workflows/speed-up-ci).
