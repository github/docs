* **Run workflows from fork pull requests** - Allows users to run workflows from fork pull requests, using a `GITHUB_TOKEN` with read-only permission, and with no access to secrets.
* **Send write tokens to workflows from fork pull requests** - Allows pull requests from forks to use a `GITHUB_TOKEN` with write permission.
* **Send secrets and variables to workflows from fork pull requests** - Makes all secrets and variables available to the fork pull request.
* **Require approval for fork pull request workflows** - Workflow runs on pull requests from collaborators without write permission will require approval from someone with write permission before they will run.
