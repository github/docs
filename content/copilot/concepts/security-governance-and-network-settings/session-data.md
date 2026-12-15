---
title: About GitHub Copilot session data
shortTitle: Session data
allowTitleToDifferFromFilename: true
intro: 'Understand what session data is, where it is stored, who can access it, and how it is managed.'
versions:
  feature: copilot
contentType: concepts
category:
  - Learn about Copilot # Copilot discovery page
docsTeamMetrics:
  - copilot-cli
redirect_from:
  - /copilot/concepts/agents/copilot-cli/chronicle
---

A session is a period of interaction with {% data variables.product.prodname_copilot_short %}, such as a conversation in an IDE or work performed by an agent. **Session data** is the information recorded about that interaction. This can include prompts and responses, tools used, and changes made to files.

Your **session history** is the collection of sessions that you can query.

Session data helps you understand and return to work performed with {% data variables.product.prodname_copilot_short %}. You can use session data to:

* **Query your session history**: Ask natural-language questions about work from your previous sessions.
* **Resume sessions**: Pick up where you left off in any previous session.
* **Fork or rewind** a session: Make a copy of a session to try a different approach, or return a session to an earlier point in the conversation.
* **Review or share** a session.
* **Generate insights** such as standup reports, workflow tips, and cost analysis.

The available capabilities depend on the surface where the session is running.

## Understanding session location and access

Where a session runs, where its data is stored, whether it is synced to your {% data variables.product.github %} account, and who can access it are separate considerations.

A locally run session can have data stored both on your machine and in your {% data variables.product.github %} account. Syncing a session does not share it with other people.

### Locally run sessions

{% data variables.copilot.copilot_cli_short %} and the {% data variables.copilot.github_copilot_app %} store the complete record of each session under `~/.copilot/session-state/`. They also store a subset of the data in a local SQLite database, referred to as the session store. The session store supports session-history queries and the `/chronicle` command.

Session storage for sessions started in an IDE is IDE-specific. For information about what session data is stored and where, see the documentation for your IDE.

### Sessions run on {% data variables.product.github %}

Cloud sessions using {% data variables.product.prodname_actions %} run in an ephemeral environment hosted by {% data variables.product.github %}. The environment is destroyed when the session ends, but the session log remains available on {% data variables.product.prodname_dotcom_the_website %}. These sessions are shared by default and visible to people with access to the repository.

Cloud sessions using sandbox run in an isolated environment hosted by {% data variables.product.github %}. While a session is stopped, the sandbox keeps a snapshot of its state so you can resume with your files and in-progress work intact. These sessions are unshared by default.

## Session syncing

By default, locally-run sessions created with {% data variables.copilot.copilot_cli_short %} or the {% data variables.copilot.github_copilot_app %} are synced to your {% data variables.product.github %} account.

For {% data variables.copilot.copilot_cli_short %}, syncing uploads the session's conversation history to your account. It does not allow anyone to control the session remotely. Turning syncing off does not delete a copy of a session that has already been uploaded.

You can control syncing for {% data variables.copilot.copilot_cli_short %} and the {% data variables.copilot.github_copilot_app %}.  See `remoteExport` in [AUTOTITLE](/copilot/reference/copilot-cli-reference/cli-config-dir-reference). In {% data variables.copilot.copilot_cli_short %}, you can also turn syncing on or off for a single run. See [AUTOTITLE](/copilot/how-tos/copilot-cli/use-copilot-cli/chronicle#controlling-session-syncing).

### Policy governing session syncing

For {% data variables.copilot.copilot_enterprise_short %} and {% data variables.copilot.copilot_business_short %} users, the applicable "**Store local sessions in the Cloud**" policy must be set to at least "View from cloud" for session data to be synced. If the policy is disabled or unconfigured, sessions are stored locally only.

## Privacy and sharing

Local sessions are unshared by default. You can share an individual local session with people who have access to the repository. Recipients have view-only access, and shared sessions are not included in queries of the recipient's own session history. See [Sharing a session](/copilot/how-tos/copilot-cli/use-copilot-cli/chronicle#sharing-a-session).

In {% data variables.copilot.copilot_cli_short %}, you can also share a session as a secret gist. Anyone with the link to a secret gist can read it.

Synced session data is tied to your personal account and is accessible only to you by default. Administrators can control whether syncing is available, but enabling syncing does not give them access to your session data.

Cloud sessions using {% data variables.product.prodname_actions %} are shared by default. They appear in the "All sessions" view on the "Agents" tab of your repository, visible to anyone with access to the repository. Cloud sessions using sandbox are unshared by default.

When you query previous interactions or use `/chronicle`,
{% data variables.product.prodname_copilot_short %} may send relevant session data, such as prompts, context, and responses, to the AI model.

## Access and retention of session data

The controls available for managing session data depend on where the session data is stored and accessed.

### Locally stored sessions

The following controls are available:

* **Share**: Create a shareable copy of the session as a link, gist, or file.
* **Delete**: Permanently remove the session from local storage.
* **Archive**: Move the session out of your active list without deleting it.

| Surface | Share | Delete | Archive |
| --- | --- | --- | --- |
| {% data variables.copilot.copilot_cli_short %} | {% octicon "check" aria-label="Supported" %} | {% octicon "check" aria-label="Supported" %} | {% octicon "x" aria-label="Not supported" %} |
| The {% data variables.copilot.github_copilot_app %} | {% octicon "check" aria-label="Supported" %} | {% octicon "check" aria-label="Supported" %} | {% octicon "check" aria-label="Supported" %} |

For {% data variables.copilot.copilot_cli_short %}, deleting a local session that has been synced to your account prompts you to choose whether to also delete the synced copy. For the {% data variables.copilot.github_copilot_app %}, deleting a local session also deletes its synced copy immediately.

### Sessions stored on {% data variables.product.prodname_dotcom_the_website %}

The following controls are available:

* **Share**: Make the session visible to people with access to the repository.
* **Delete**: Permanently remove the session record from {% data variables.product.prodname_dotcom_the_website %}.
* **Archive**: Move the session out of the active list on {% data variables.product.prodname_dotcom_the_website %} without deleting it.

| Session source | Share | Delete | Archive |
| --- | --- | --- | --- |
| Synced {% data variables.copilot.copilot_cli_short %} session | {% octicon "check" aria-label="Supported" %} (Unshared by default) | {% octicon "check" aria-label="Supported" %} | {% octicon "check" aria-label="Supported" %} |
| Synced session from the {% data variables.copilot.github_copilot_app %} | {% octicon "check" aria-label="Supported" %} (Unshared by default) | {% octicon "check" aria-label="Supported" %} | {% octicon "check" aria-label="Supported" %} |
| Cloud session using {% data variables.product.prodname_actions %} | {% octicon "check" aria-label="Supported" %} (Shared by default) | {% octicon "x" aria-label="Not supported" %} | {% octicon "check" aria-label="Supported" %} |
| Cloud session using sandbox | {% octicon "check" aria-label="Supported" %} (Unshared by default) | {% octicon "check" aria-label="Supported" %} | {% octicon "check" aria-label="Supported" %} |

For more information, see:

* **{% data variables.copilot.copilot_cli_short %}**: [AUTOTITLE](/copilot/how-tos/copilot-cli/use-copilot-cli/chronicle)
* **The {% data variables.copilot.github_copilot_app %}**: [AUTOTITLE](/copilot/how-tos/github-copilot-app/agent-sessions)
* **Cloud sessions using {% data variables.product.prodname_actions %}**: [AUTOTITLE](/copilot/how-tos/copilot-on-github/use-copilot-agents/manage-and-track-agents)

For information about the session data controls available for {% data variables.product.prodname_copilot_short %} in an IDE, see the documentation for that IDE.

## Session management for {% data variables.copilot.copilot_cli_short %}

For {% data variables.copilot.copilot_cli_short %} specifically, you can manage locally stored session data using slash commands or by manually interacting with the session files located at `~/.copilot/session-state/`. Each session has its own directory there, containing the session's conversation history and related files, such as checkpoints. The session store is a separate file, `~/.copilot/session-store.db`.

### Deleting session data

You can delete session data stored locally on your machine. You can also delete sessions that have been synced to your {% data variables.product.github %} account. You can do this in {% data variables.copilot.copilot_cli_short %} or on {% data variables.product.prodname_dotcom_the_website %}.

Deleting a session with the `/session` slash command, in {% data variables.copilot.copilot_cli_short %}, removes it from your local session list and from the session store. For a synced session, `/session delete` also offers **Delete local only**, which keeps the synced copy in your account, or **Delete local and synced data**, which deletes both copies.

Deleting session directories manually from `~/.copilot/session-state/` does not remove the sessions from the session store, so they can still appear in session-history queries and `/chronicle` results.

See [AUTOTITLE](/copilot/how-tos/copilot-cli/use-copilot-cli/chronicle#deleting-sessions).

### Re-indexing the session store

If local session files are moved, restored from a backup, or no longer represented in the session store, `/chronicle reindex` rebuilds the session store from the files under `~/.copilot/session-state/`. Reindexing does not remove sessions whose directories were deleted manually. See [AUTOTITLE](/copilot/how-tos/copilot-cli/use-copilot-cli/chronicle#reindexing-the-session-store).

## Further reading

* [AUTOTITLE](/copilot/how-tos/copilot-cli/use-copilot-cli/chronicle)
* [AUTOTITLE](/copilot/how-tos/copilot-on-github/use-copilot-agents/manage-and-track-agents)
* [AUTOTITLE](/copilot/how-tos/github-copilot-app/agent-sessions)
