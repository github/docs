---
title: 'Creating a repository for your project on GitHub'
shortTitle: 'Create your repository'
intro: 'Create a repository on {% data variables.product.github %} to store your code, track its history, and build a software project you can share.'
allowTitleToDifferFromFilename: true
versions:
  fpt: '*'
  ghes: '*'
  ghec: '*'
redirect_from:
  - /get-started/quickstart/uploading-a-project-to-github
  - /get-started/start-your-journey/uploading-a-project-to-github
category:
  - Start your GitHub journey
contentType: get-started
---

In this tutorial, you'll create the repository you'll use throughout this series. You'll build a small software project called `stargazers-log`. By the end of the journey, you'll plan work, write code, review changes, and deploy your code to a live website.

`stargazers-log` is a simple website that tracks and displays repositories you have starred. It helps you build a personal catalog of tools and code examples you care about. Starring repositories also helps you bookmark projects for later and show appreciation to maintainers. To find projects worth starring, see [AUTOTITLE](/get-started/exploring-projects-on-github/discovering-projects-on-github).

{% data reusables.enterprise.url-substitute-note %}

## Prerequisites

* An account on {% data variables.product.github %}. To sign up, go to [https://github.com/signup](https://github.com/signup?ref_product=github&ref_type=engagement&ref_style=text). For step-by-step help, see [AUTOTITLE](/account-and-profile/how-tos/account-management/creating-an-account-on-github).

If you use {% data variables.product.prodname_emus %} or {% data variables.product.prodname_ghe_server %}, contact your enterprise or site administrator for information about your account on {% data variables.product.prodname_enterprise %}.

## What is a repository?

A repository is where you keep code and files for a software project on {% data variables.product.github %}. It stores your files, tracks each change as a commit, and gives collaborators a shared place to work. Most software projects—from a single web page to a large application—live in their own repository.

## Creating your repository

Follow these steps to create the repository for this series.

{% ifversion fpt or ghec %}

1. In the upper-right corner of any page on {% data variables.product.github %}, select {% octicon "plus" aria-label="Create new" %}, then click **New repository**.

   Alternatively, go to [new repository page on {% data variables.product.prodname_dotcom_the_website %}](https://github.com/new?ref_product=github&ref_type=engagement&ref_style=text) to open the new repository form directly.

{% else %}

1. On {% data variables.location.product_location %}, in the upper-right corner of any page, select {% octicon "plus" aria-label="Create new" %}, then click **New repository**.

{% endif %}

1. Use the **Owner** dropdown menu to select your personal account to own the repository.
1. In the **Repository name** field, type `stargazers-log`.
1. In the **Description** field, type a short description, such as "A log of the repositories I've starred."
1. Use the **Choose visibility** dropdown menu to select **Public** so you can publish your software project to a live site later in this series.
1. Select **Add README**. This gives your repository a starting file and a place to describe your software project.
1. You do not need to add a `.gitignore` or license file for this software project, so leave those options unchanged.
1. Click **Create repository**.

## Finding your way around your repository

After you create your repository, {% data variables.product.github %} opens its main page. This page lists your repository's files and displays your README below them.

The tabs under your repository name take you to the areas you'll use later in this series:

* **Code**: View and edit your files. This is the main page of your repository.
* **Issues**: Plan and track your work.
* **Pull requests**: Propose and review changes.
* **Actions**: Run automated workflows, such as deploying your website.
* **Settings**: Configure your repository and features such as {% data variables.product.prodname_pages %}.

To return to your repository later, click your profile picture in the upper-right corner of any page, click **{% octicon "repo" aria-hidden="true" aria-label="repo" %} Repositories**, then click **stargazers-log**.

## Adding a starter web page

Your software project will grow into a small web page, so add an `index.html` file to hold its content.

1. On the main page of your `stargazers-log` repository, above the list of files, select **Add file**, then click **Create new file**.
1. In the file name field, type `index.html`.
1. In the file editor, add the following starter content.

   ```html copy
   <!DOCTYPE html>
   <html lang="en">
     <head>
       <meta charset="utf-8">
       <title>Stargazers log</title>
     </head>
     <body>
       <h1>Stargazers log</h1>
       <p>A log of the repositories I've starred.</p>
     </body>
   </html>
   ```

1. Click **Commit changes**.
1. In the dialog that opens, keep the default option to commit directly to the `main` branch, then click **Commit changes**.

## What you accomplished

| Task | Outcome |
| ---- | ------- |
| Created a repository | You created `stargazers-log` to store your software project on {% data variables.product.github %}. |
| Added a README | You gave your software project a place to describe itself. |
| Added a web page | You created `index.html` as the starting point for your site. |

## Next steps

* Now that your software project has a home, plan the work you want to do. Continue to [AUTOTITLE](/get-started/start-your-journey/planning-your-work).
