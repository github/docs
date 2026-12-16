---
title: What is GitHub?
shortTitle: What is GitHub?
intro: '{% data variables.product.github %} is a platform that supports your entire software development process, from planning work to deploying and operating software.'
versions:
  fpt: '*'
  ghes: '*'
  ghec: '*'
redirect_from:
  - /get-started/quickstart/about-github-and-git
  - /get-started/start-your-journey/about-github-and-git
category:
  - Start your GitHub journey
contentType: concepts
---

{% data variables.product.github %} is a platform for building software. Whether you are starting a new project or contributing to an existing one, {% data variables.product.github %} brings together the tools and workflows you need across every stage of the software development life cycle (SDLC).

## {% data variables.product.github %} and the software development life cycle

The software development life cycle describes the stages a software project moves through, from the first idea to running code in production. {% data variables.product.github %} is designed to support every stage of that process.

| Stage | What you can do on {% data variables.product.github %} |
|---|---|
| Plan | Track your work, set milestones, and organize long-term projects. |
| Create | Write and store code, develop new features safely, and create a clear timeline of your changes. |
| Review | Suggest changes to your project, discuss your updates with reviewers, and apply feedback. |
| Test | Automate checks to validate every change before it merges. |
| Deploy | Ship software with automated deployment workflows and release management. |
| Operate | Monitor applications, manage dependencies, and find and fix security issues. |

You do not need to use every stage at once. Many people start with a repository and a few issues, then expand their use of the platform as their project grows.

## {% data variables.product.github %} and Git

{% data variables.product.github %} is based on the open-source software, Git.

Git is a version control system that tracks changes to files. It lets you work on your own copy of a project, record a history of your changes, and merge your work with other people's changes safely.

{% data variables.product.github %} builds on Git by hosting your Git projects, called **repositories**, in the cloud, as well as adding planning and collaboration tools that make it easier for teams to work together.

For more information about Git, see [AUTOTITLE](/get-started/using-git/about-git).

## Is {% data variables.product.github %} right for me?

{% data variables.product.github %} is used by students, developers, project managers, security teams, data scientists, researchers, human resources and legal staff, and many others across organizations of all sizes.

Some of the most common reasons people use {% data variables.product.github %} are:

* Store and manage code with version control.
* Write code, review code, manage security vulnerabilities and updates.
* Collaborate and socialize on projects.
* Contribute to open source software.
* Track and manage projects.
* Automate software development workflows like CI/CD, testing, and deployments.
* Showcase and share work.
* Publish and release software packages.
* Host documentation and websites.
* Participate in software development communities and discussions.
* Use AI-powered tools and agents to help write, understand, review, and automate code development faster.

## Where do I start?

The best way to learn {% data variables.product.github %} is to use it. The hands-on tutorials in [AUTOTITLE](/get-started/start-your-journey) walk you through building a small website, called `stargazers-log`, step by step. You don't need to know Git before you start.

As you work through the tutorials, you'll:

* **Create a repository for your software project** and store the code on {% data variables.product.github %}.
* **Plan your work** by creating issues and tracking your project work.
* **Connect to your code on your local machine** and use the {% data variables.product.prodname_desktop %} application to manage code changes with Git.
* **Write and store your code**, optionally pair with an AI assistant, and sync your changes with {% data variables.product.github %}.
* **Review your proposed code changes** by creating pull requests and reviewing your own changes before you merge.
* **Deploy your website** using automated deployment workflows, allowing you to publish a basic website for your software project.

## Next steps

To follow the tutorials, you need an account on {% data variables.product.github %}.

{% ifversion fpt or ghec %}

* If you don't have a personal account yet, [sign up for {% data variables.product.github %}](https://github.com/signup?ref_product=github&ref_type=engagement&ref_style=text). For help, see [AUTOTITLE](/account-and-profile/how-tos/account-management/creating-an-account-on-github).

{% else %}

* If you don't have an account on {% data variables.location.product_location %}, contact your site administrator.

{% endif %}

* When you're signed in, create the repository you'll use throughout the series. Continue to [AUTOTITLE](/get-started/start-your-journey/creating-a-repository-for-your-project-on-github).
