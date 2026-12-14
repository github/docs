---
title: 'Copilot code review holiday offer: 30% off automatic Adaptive reviews'
allowTitleToDifferFromFilename: true
versions:
  fpt: '*'
category:
  - Review product and program terms
---

## The offer

From **12:00 a.m. December 15, 2026 through 11:59:59 p.m. December 31, 2026, Pacific Time**, eligible automatic Copilot code reviews that run at **Adaptive** effort get **30% off**.

The discount applies automatically. You don't need to sign up or use an offer prompt. Every eligible review gets it, including reviews from settings you turned on before the offer started.

**To opt out,** contact GitHub Support at https://support.github.com/contact and ask to be excluded from the offer. Reviews billed after we process your request are billed at the regular rate.

A review's time is when GitHub starts it, not when it's billed.

**How you'll know:**
* **On reviews:** a discounted review may show a note saying it was 30% off, at most once per pull request. Notes stay visible after the offer ends. A review without a note can still have been discounted.
* **Before the offer ends:** GitHub will send a reminder that automatic Adaptive reviews stay on and will be billed at the regular rate from January 1.

## What's discounted

* **What's reduced:** the AI credits (or premium requests, depending on your plan) recorded for each eligible review are reduced by 30% before your rate is applied.
* **Your rate:** that rate is whatever would otherwise apply to your usage, including any regional adjustment and any negotiated price, where your agreement permits the offer.
* **On your bill:** the discount shows as fewer AI credits (or premium requests), not as a separate discount line. Discounts on your rate, such as a negotiated price or a Microsoft Azure Consumption Discount (ACD), still apply on top.
* **Not discounted:** subscription fees, GitHub Actions minutes, and any other charges.
* **Rounding:** discounted AI-credit quantities are rounded up to the next billionth of a credit. Premium-request quantities are reduced by 30% without that rounding.
* **Other promotions:** the discount doesn't combine with other promotional discounts on the same usage unless GitHub says otherwise.

**30% off doesn't guarantee a lower bill.** Your total usage and spending may go up if you turn on more automatic reviews, turn on reviews of new pushes, or switch from a lower effort level such as Lite.

## Which reviews qualify

**Automatic reviews qualify.** A review is automatic when it's requested by:
* a ruleset; or
* a person's automatic-review setting, including reviews of new pushes.

**These don't qualify:**
* **Manual reviews:** reviews requested manually, even at Adaptive. A review counts as manual or automatic according to how it was first requested: a later automatic trigger doesn't make a pending manual request eligible, and a later manual action doesn't change a pending automatic one.
* **Other effort levels:** reviews set to run at Lite, Balanced or Max.

**An Adaptive review stays eligible whatever depth it picks.** That holds when Adaptive internally works at Lite, Balanced or Max depth, and when an organization's or enterprise's maximum effort limits how deep it goes, even if that maximum is Lite.

## Which effort a review uses

The first setting that applies, in this order, decides the review's effort:

1. **An effort chosen when the review is requested.**
1. **The effort saved with the pull request's most recent Copilot review request,** even if that review didn't finish. A pull request last reviewed at Lite, Balanced or Max keeps that effort. It doesn't become eligible just because you later change a default to Adaptive.
1. **The effort setting of the person requesting the review.**
   * For automatic reviews, this is usually the pull request's author.
   * For a review triggered when a pull request is marked ready for review, it's the person who marked it ready.
1. **The repository's effort setting.**
1. **For a repository owned by an organization, the organization's default,** or its enterprise's default if the organization hasn't set one. **For a repository owned by a person, that person's effort setting.**
1. **Otherwise, Balanced.**

A setting of Adaptive is skipped wherever Adaptive isn't available.

## What the offer prompt changes

You don't need an offer prompt to get the discount. Reviews of new pushes aren't required for the discount either: if you turn them off, your other automatic Adaptive reviews still get 30% off. Prompts are a shortcut to the settings below. Selecting one changes real settings. **They will not auto-revert to previous settings after December 31.** Whether you use the prompt or change the settings manually, they will remain enabled until you or another user changes them. Reviews after December 31 are billed at the regular rate. Use a prompt only if you have the permissions and billing authority needed for the change.

**For an organization** (organization admins):
* **Turn on:**
  * **Turns on Copilot code review for the organization if it's off.** That also activates the existing Copilot rulesets of the organization, its repositories and its enterprise, with their own settings. Those may include reviews of new pushes or draft pull requests, and generate more usage and charges.
  * **Uses or adds a ruleset.** It uses an existing Copilot ruleset that covers every repository, or adds one. A ruleset covering only some repositories doesn't stop it adding one. Rulesets the prompt adds don't review drafts.
  * **Turns on reviews of new pushes.**
  * **Sets the organization's default effort to Adaptive.** Existing repository and personal effort settings stay in effect, and reviews qualify only where the effective effort is Adaptive.
* **Switch to Adaptive:** sets the organization's default effort to Adaptive. If reviews of new pushes are off, it also turns them on in its Copilot ruleset.
* **Review new pushes:** turns on reviews of new pushes in its Copilot ruleset.

**For a repository** (repository admins, where the organization already allows Copilot code review):
* **Turn on:** adds a ruleset that requests Copilot reviews of pull requests into the default branch, including new pushes. It also sets the repository's effort to Adaptive.
* **Switch to Adaptive:** sets the repository's effort to Adaptive. If reviews of new pushes are off, it also turns them on.
* **Review new pushes:** turns on reviews of new pushes.
* **New pushes for a repository without its own Copilot ruleset:** turning them on adds a ruleset for the default branch.
* **Authors' personal effort settings still take precedence.**

**For yourself:**
* **Turn on:** turns on your automatic-review setting, including new pushes. It covers pull requests you open and pull requests you mark ready for review, even if someone else opened them. A draft-review preference you set before also takes effect again. It also sets your personal effort to Adaptive. That effort also applies to reviews you request manually, which aren't discounted.
* **Switch to Adaptive:** sets your effort to Adaptive. If reviews of new pushes are off, it also turns them on.
* **Review new pushes:** turns on reviews of new pushes.

**Any prompt** may also request a Copilot review of the pull request you're viewing right away.

**Prompts never get around your account's own controls.** They don't override enterprise policies, required authorization for paid usage, or spending limits.

## After December 31

The discount ends automatically. Your settings and automatic reviews stay on unless you change them, and reviews started after the offer ends are billed at the regular rate.

To change effort or turn off automatic reviews, depending on your permissions:
* **Personal:** https://github.com/settings/copilot/code_review
* **Repository:** `https://github.com/OWNER/REPO/settings/copilot/code_review`
* **Organization:** `https://github.com/organizations/ORG/settings/copilot/code_review`
* **Organization rulesets:** `https://github.com/organizations/ORG/settings/rules`

Turning off your personal automatic-review setting doesn't stop reviews requested by organization or repository rulesets.

GitHub will provide any additional notices required by law or your agreement.

## Who's eligible

**The offer applies only on GitHub.com and GHE.com.** It doesn't apply to GitHub Enterprise Server (GHES).

Eligible GitHub.com and GHE.com usage of customers who also use GHES can still qualify.

**Not eligible:**
* **Trade-restricted parties, destinations and uses:** except where an applicable authorization permits it, parties, destinations, end users and end uses restricted under sanctions, export controls or GitHub's Copilot-specific trade controls, including blocked or denied parties.
* **Purchases that can't take the discount:** marketplace or negotiated purchases whose arrangement doesn't support or permit the discount.

**Users without a paid Copilot license can qualify** when their organization authorizes and pays for their reviews. The discount applies to the review's billing source. Exclusions also apply to the repository's organization and enterprise and, for reviews billed to a person, to the organizations and enterprises that provide that person's Copilot license.

**Usage that can't meet binding requirements is excluded:** usage that can't meet the customer's data-residency, FedRAMP or other contractual requirements. The same customer's other eligible usage can still qualify.

**Enterprise Managed Users:** no offer prompts are shown, but their organizations' automatic Adaptive reviews still qualify.

## Changes to the offer

GitHub may change or end the offer for reviews not yet billed, subject to applicable law and any required notice. Changes won't remove discounts already applied to billed reviews.
