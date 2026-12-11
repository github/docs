---
title: 'Keep CI fast with a continuous agent loop'
shortTitle: Speed up CI
intro: 'Set up three {% data variables.product.prodname_copilot_short %} {% data variables.copilot.copilot_automations %} that find delays in your CI, propose small fixes, and measure each fix on your real CI.'
versions:
  feature: copilot
contentType: tutorials
category:
  - Accelerate PR velocity
allowTitleToDifferFromFilename: true
---

Continuous integration (CI) runs builds and tests when someone proposes a code change. When those checks are slow, every fix waits longer, and finding the cause usually means digging through logs by hand. In this tutorial, you build a loop of three {% data variables.product.prodname_copilot %} {% data variables.copilot.copilot_automations %} that does that work for you, so your team spends its time reviewing speedups instead of hunting for them. One finds the biggest delay in your CI, one proposes a small fix, and one measures the fix on your real CI. Your team only hears about a fix when the numbers show it helped, and a person always decides what merges.

Each automation does one job and hands off to the next by opening an issue, opening a pull request, or adding a label. Your existing {% data variables.product.prodname_actions %} CI runs on every proposed fix, and a person reviews and merges the ones that help.

![Diagram of three Copilot automations that find a CI delay, propose a fix, and measure it, then ask a person to review fixes that help.](/assets/images/help/copilot/automations/speed-up-ci-architecture.svg)

## Prerequisites

* A private or internal {% data variables.product.prodname_dotcom %} repository that runs its builds and tests with {% data variables.product.prodname_actions %}. {% data variables.copilot.copilot_automations_cap %} aren't available in public repositories.
* Any paid {% data variables.product.prodname_copilot_short %} plan ({% data variables.copilot.copilot_automations %} aren't in {% data variables.copilot.copilot_free_short %}).
* {% data variables.copilot.copilot_cloud_agent %} and {% data variables.copilot.copilot_automations %} enabled for the repository. If they're off, ask an organization owner to turn them on. See [AUTOTITLE](/copilot/how-tos/administer-copilot/manage-for-organization/add-copilot-cloud-agent).
* Admin access to the repository, so you can change its rules and settings.

For more information about how {% data variables.copilot.copilot_automations %} work, see [AUTOTITLE](/copilot/concepts/agent-capabilities/agent-powered-workflows-and-operations/about-automations).

## Step 1: Add labels

The automations use labels to pass work along and to keep track of where each fix stands. Create two labels:

* `ci-speedup`: The "Find the delay" automation adds this label to the issue it opens. The label starts the "Propose a fix" automation.
* `ci-faster`: The "Check the results" automation adds this label when a fix is faster. The label stops that automation from measuring the same fix again.

To create each label:

1. In your repository, go to **Issues** > **Labels**.
1. Click **New label**.
1. Enter the label name, then click **Create label**.

## Step 2: Let CI run on {% data variables.product.prodname_copilot_short %}'s pull requests

Your CI needs to run on the pull requests {% data variables.product.prodname_copilot_short %} opens, so you need to enable this.

The automations measure the time until your required checks pass, so your default branch needs a ruleset that requires them. If it already has a ruleset with **Require status checks to pass**, skip to the next set of steps. Otherwise, create one:

1. Go to **Settings** > **Rules** > **Rulesets** > **New ruleset** > **New branch ruleset**.
1. Set **Enforcement status** to **Active**, and add the default branch as the target.
1. Turn on **Require status checks to pass**, and add your build and test jobs.
1. Select **Create**.

For more information, see [AUTOTITLE](/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository).

Then let CI run on the pull requests without waiting for approval:

1. Go to **Settings** > **Copilot** > **Cloud**.
1. Under **Policies**, turn off **Require approval for workflow runs**.
1. Turn off **Require approval for workflows on automation pull requests**.

If you leave these policies on, CI won't start on {% data variables.product.prodname_copilot_short %}'s pull requests until someone with write access selects **Approve and run workflows**.

> [!WARNING]
> {% data reusables.copilot.automations.workflow-approval-warning %}

## Step 3: Create the "Find the delay" automation

This agent reads your recent CI runs and saves the current baseline time for how long it takes your CI to complete. It then opens one issue for the biggest delay.

Each automation below uses the **Shared** type. A shared automation acts as {% data variables.product.prodname_copilot_short %} instead of as you, so the loop belongs to the team, and its AI credits are charged to the repository owner.

{% data reusables.copilot.cloud-agent.create-automation-manually %}

1. Name it **Find the delay**.

1. Set **Type** to **Shared**.

1. Under **Triggers**, select **Choose a trigger** > **Schedule**, and set **Runs** to **Daily**. Pick an hour when your team uses CI less. Schedule triggers don't have a query, so the prompt checks whether a fix is already in progress.

1. In **Prompt**, paste:

   ```markdown
   You find the biggest delay in this repository's CI. Never change code, open pull requests, or merge.

   CI time means the time from a push until all required checks pass. Use the median, not the fastest or slowest run.

   1. Read the last 7 days of GitHub Actions runs on the default branch and on merged pull requests.
   2. Find the open issue named "CI speedups". If there isn't one, create it. Update its description with the current median CI time, the slowest required job, and links to the runs you used. This is the baseline.
   3. If any issue or pull request labeled ci-speedup is still open, stop. Only one fix runs at a time.
   4. Find the single biggest delay. Read closed ci-speedup issues first, and don't propose a change that already failed unless you have new evidence.
   5. Open one issue labeled ci-speedup. Describe the delay, the evidence with run links, and one small change that could fix it. The change must keep every test and required check, can't add blanket retries or lower test coverage, and can't widen workflow permissions or touch secrets.
   ```

1. Under **Tools**, select **Choose a tool**, then select the following:

   * **Actions**: **List workflows**, **Get workflow**, and **Get job logs**.
   * **Pull Requests**: **Search PRs**.
   * **Issues**: **Read issue**, **Search issues**, **Create issue**, **Update issue body**, and **Update issue or PR labels**.
   * **Repos**: **Get file** and **Search code**.

   The tools are the limit on what the agent can do, so this agent can't change code.

1. Under **AI credit limits**, set **Per run** to 30, the lowest it allows, and set a **Daily** limit that fits your budget. The form recommends a daily limit so repeated runs can't use unlimited credits. Adjust both after you see a few runs.

1. Select **Create automation**.

## Step 4: Create the "Propose a fix" automation

This agent makes the one change the issue describes and opens a pull request, so your CI can run on it.

{% data reusables.copilot.cloud-agent.create-automation-manually %}

1. Name it **Propose a fix**.

1. Set **Type** to **Shared**.

1. Under **Triggers**, add **Issue labeled** and configure it:

   * Select **Include activity from Copilot in the cloud, including automations**, so issues opened by the "Find the delay" automation start this one.
   * Set **Configured tools can change** to **Anything in this repository**. This automation creates a branch and a pull request.
   * Open **More options**, select **Add added label**, and choose `ci-speedup`.
   * In **Query**, enter `is:open`.

   The trigger now starts only for open issues that just got the label, so the prompt doesn't need to check.

1. In **Prompt**, paste:

   ```markdown
   Work only on the issue that started this run. First look for an open pull request that already links it. If one exists, stop.

   1. Make the one change the issue describes, as small and easy to undo as possible. Keep every test and every required check. Don't add blanket retries, lower test coverage, widen workflow permissions, or touch secrets.
   2. Commit and push only to the branch you were given. Put "Fixes #<issue number>" in every commit message.
   3. Open the pull request yourself, ready for review (not a draft), and label it ci-speedup. In the description, include "Fixes #<issue number>" and the baseline CI time from the "CI speedups" issue.
   4. Don't wait for checks to finish. Check the results measures them later.
   5. Your final summary may replace the pull request description when your run ends, so it must also include the line "Fixes #<issue number>".

   Never merge.
   ```

1. Under **Tools**, select **Choose a tool**, then select the following:

   * **Pull Requests**: **Search PRs** and **Create PR**.
   * **Issues**: **Read issue**, **Search issues**, **Update issue or PR labels**, and **Add PR or issue comment**.
   * **Repos**: **Get file**, **Search code**, and **Commit and push changes**.

   Don't select **Merge PR** under **Pull Requests**.

1. Under **AI credit limits**, set **Per run** higher than the other two, for example 100, because this agent writes and checks code. Set a **Daily** limit, then select **Create automation**.

## Step 5: Create the "Check the results" automation

This agent compares each fix's CI time with the baseline. If the fix helps, it asks a person to review it. If not, it closes it.

{% data reusables.copilot.cloud-agent.create-automation-manually %}

1. Name it **Check the results**.

1. Set **Type** to **Shared**.

1. Under **Triggers**, select **Choose a trigger** > **Schedule** and configure it:

   * Keep **Runs: Hourly**. Automations can start when a workflow run fails, but not when one succeeds, so this agent checks once an hour and stops right away when nothing is ready.
   * Set **Configured tools can change** to **Anything in this repository**. This automation may push a commit to run the checks again.

   Schedule triggers don't have a query, so the prompt picks which pull requests to check.

1. In **Prompt**, paste:

   ```markdown
   You measure proposed CI fixes. Never merge or change code other than empty commits.

   CI time means the time from a push until all required checks pass.

   1. Find open pull requests labeled ci-speedup and not labeled ci-faster. If there are none, or their checks are still running, stop.
   2. If the checks failed or ran fewer tests than main, comment why, close the pull request and the issue it fixes, and stop.
   3. Compare the pull request's CI time with the baseline in the "CI speedups" issue. If the result is too close to call, push an empty commit to run the checks again, up to two more times in total.
   4. If the fix saves at least one minute, or clearly cuts failed runs without slowing CI: post the before and after times with run links, and add the ci-faster label. If the description doesn't say "Fixes #N", add that line to the end of it. Then request a review from @TEAM-NAME.
   5. Otherwise, post the times and why the fix didn't help, then close the pull request and the issue it fixes.
   ```

   Before you save the prompt, replace `@TEAM-NAME` with the team or person who should review CI changes.

1. Under **Tools**, select **Choose a tool**, then select the following:

   * **Actions**: **List workflows**, **Get workflow**, and **Get job logs**.
   * **Pull Requests**: **Read PR**, **Search PRs**, **Update PR body**, and **Request reviewers**.
   * **Issues**: **Read issue**, **Search issues**, **Add PR or issue comment**, **Update issue or PR labels**, and **Update issue state**.
   * **Repos**: **Commit and push changes**.

   Don't select **Merge PR** under **Pull Requests**.

1. Under **AI credit limits**, set **Per run** to 30 and a **Daily** limit. This one runs 24 times a day, so the daily limit matters most. Then select **Create automation**.

## Step 6: Run the automations

1. Open the "Find the delay" automation and select **Run now**.
1. In **Choose trigger event**, keep **Trigger** set to **Schedule** and select **Run now**.
1. Wait for the run to appear in the sessions list.
1. Watch the loop run. You should see:
   * A "CI speedups" issue with the baseline.
   * An issue labeled `ci-speedup`.
   * A pull request from "Propose a fix", with your CI running on it.

   Once the checks finish, open the "Check the results" automation and select **Run now** the same way, instead of waiting for its next hourly run.
1. Check the result. The pull request ends in one of two ways:
   * If the change made CI faster, it gets a comment with the before and after times, the `ci-faster` label, and a review request for your team.
   * If it didn't, it's closed with a note.
1. Review the numbers and the change, then merge it or close it. The next daily run saves the new baseline and looks for the next delay.

The automations keep running until you turn them off. "Find the delay" runs daily, "Check the results" runs hourly, and "Propose a fix" runs whenever an issue gets the `ci-speedup` label. Before you let them run unattended, try them on one repository and check what each automation produces.

To stop the automations:

1. Go to **Agents** > **Automations**.
1. Open each automation and switch **Enabled** off.

## Next steps

* To learn how to create and test an automation, see [AUTOTITLE](/copilot/how-tos/use-copilot-agents/cloud-agent/create-automations).
* To see another set of automations that work together, see [AUTOTITLE](/copilot/tutorials/automate-workflows/test-and-fix-your-app).
