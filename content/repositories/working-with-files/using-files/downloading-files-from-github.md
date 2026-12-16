---
title: Downloading files from GitHub
shortTitle: Download files
intro: Learn how to download files from {% data variables.product.github %}, and understand the difference between downloading, cloning, and forking.
versions:
  fpt: '*'
  ghec: '*'
  ghes: '*'
redirect_from:
  - /get-started/quickstart/downloading-files-from-github
  - /get-started/start-your-journey/downloading-files-from-github
category:
  - Work with files
---

## Introduction

{% ifversion fpt or ghec %}

{% data variables.product.prodname_dotcom_the_website %} is home to millions of open-source software projects, that you can copy, customize, and use for your own purposes.

{% endif %}

There are different ways to get a copy of a repository's files on {% data variables.product.github %}. You can:
* **Download** a snapshot of a repository's files as a zip file, a single file, or a release asset to your own (local) computer.
* **Clone** a repository to your local computer using Git.
* **Fork** a repository to create a new repository on {% data variables.product.github %}.

Each of these methods has its own use case, which we'll explain in the next section.

This article focuses on downloading files to your local computer. For example, if you've found some interesting content in a repository on {% data variables.product.github %}, downloading is a simple way to get a copy of the content, without using Git or applying version control.

Choose the section that matches what you want to download:

* **All of a repository's files**: See [Downloading a repository's files](#downloading-a-repositorys-files).
* **One file**: See [Downloading a single file](#downloading-a-single-file).
* **An application, installer, or other file attached to a release**: See [Downloading release assets](#downloading-release-assets).

### Understanding the differences between downloading, cloning, and forking

| Term     | Definition | Use case |
| ------------- | ------------- | -------|
|  Download   |  To save a snapshot of a repository's files to your local computer. | You want to use or customize the content of the files, but you're not interested in applying version control. |
|  Clone   |  To make a full copy of a repository's data, including all versions of every file and folder. | You want to work on a full copy of the repository on your local computer, using Git to track and manage your changes. You likely intend to sync these locally-made changes with the {% data variables.product.github %}-hosted repository. For more information, see [AUTOTITLE](/repositories/creating-and-managing-repositories/cloning-a-repository).  |
|  Fork   |  To create a new repository on {% data variables.product.github %}, linked to your personal account, that shares code and visibility settings with the original ("upstream") repository. |  You want to use the original repository's data as a basis for your own project on {% data variables.product.prodname_dotcom %}. Or, you want to use the fork to propose changes to the original ("upstream") repository. After forking the repository, you still might want to clone the repository, so that you can work on the changes on your local computer. For more information, see [AUTOTITLE](/pull-requests/how-tos/work-with-forks/fork-a-repo). |

## Downloading a repository's files

For the tutorial, we'll use a demo repository ([octocat/Spoon-Knife](https://github.com/octocat/Spoon-Knife)).

1. Navigate to [octocat/Spoon-Knife](https://github.com/octocat/Spoon-Knife).
{% data reusables.repositories.click-code-dropdown %}
{% data reusables.repositories.download-zip %}

You now have a copy of the repository's files saved as a zip file on your local computer. You can edit and customize the files for your own purposes.

## Downloading a single file

If you only need one file, you can download it without downloading the rest of the repository.

{% data reusables.repositories.navigate-to-repo %}
1. In the list of files, click the file you want to download.
1. In the upper-right corner of the file view, click **{% octicon "download" aria-label="Download raw file" %}**.

## Downloading release assets

Many projects publish applications, installers, and other files as assets on a release. If a project's README tells you to download the latest version of its software, look for it on the project's releases page.

If you don't see **Releases**, check the repository's README for download or installation instructions.

{% data reusables.repositories.navigate-to-repo %}
{% data reusables.repositories.releases %}
1. Find the release you want to download. The most recent release is usually at the top of the page.
1. Scroll down to the "Assets" section of the release. If the section is collapsed, click **Assets** to expand it.
1. Click the name of the file you want to download.

If a release only includes **Source code (zip)** and **Source code (tar.gz)** files, the project hasn't attached any other assets to the release. For more information about source code files, see [AUTOTITLE](/repositories/working-with-files/using-files/downloading-source-code-archives).
