---
title: About local sandboxing for {% data variables.product.prodname_copilot %}
shortTitle: Local sandboxing
allowTitleToDifferFromFilename: true
intro: 'Local sandboxes provide isolated execution environments that let {% data variables.product.prodname_copilot_short %} safely interact with code, tools, filesystem, and network resources securely on your local machine.'
versions:
  feature: copilot
redirect_from:
  - /copilot/concepts/about-cloud-and-local-sandboxes
contentType: concepts
category:
  - Learn about Copilot
  - Learn about Copilot CLI
  - Mains - Hard code your meal
docsTeamMetrics:
  - copilot-cli
---

## Introduction

{% data variables.product.prodname_copilot_short %} local sandboxes are the execution platform powering secure sandboxed experiences for {% data variables.copilot.copilot_cli %} and the {% data variables.copilot.github_copilot_app %}. As {% data variables.product.prodname_copilot_short %} takes more actions on your behalf—running tools, executing commands, and modifying files—sandboxing provides the isolation, portability, and policy controls needed to adopt agentic workflows safely.

Sandboxing is available in both {% data variables.copilot.copilot_cli %} and the {% data variables.copilot.github_copilot_app %}, but the two surfaces expose it differently:

* In {% data variables.copilot.copilot_cli_short %}, you control local sandboxing with the commands and settings described in this article.
* In the {% data variables.copilot.github_copilot_app %}, you can use local sandboxing for sessions in the repositories and folders on your machine. The settings for each repository or folder define the default for new sessions, and you can change sandboxing for an active session. The app's local sandbox settings don't apply to cloud sessions, or to sessions that run on a remote host, such as an SSH host or a WSL distribution. For more information, see [AUTOTITLE](/copilot/how-tos/github-copilot-app/agent-sessions#using-cloud-and-local-sandboxes).

Local sandbox settings are configured separately in {% data variables.copilot.copilot_cli_short %} and the {% data variables.copilot.github_copilot_app %}. Enabling or configuring local sandboxing in one surface does not change it in the other. The one exception is on macOS, where app sessions use the keychain access setting from your {% data variables.copilot.copilot_cli_short %} settings. See [AUTOTITLE](/copilot/how-tos/cloud-and-local-sandboxes/configuring-local-sandbox-settings#configuring-authentication-settings).

With sandboxing, you can choose where {% data variables.product.prodname_copilot_short %} runs:

* **Local sandboxing**: Run {% data variables.product.prodname_copilot_short %} securely on your own machine. The commands that {% data variables.product.prodname_copilot_short %} runs have restricted access to your filesystem, network, and system capabilities. You can use local sandboxing at no extra charge.
* **Cloud sandboxing**: Run an entire {% data variables.product.prodname_copilot_short %} session remotely, inside a fully isolated, ephemeral Linux environment hosted by {% data variables.product.github %}. Cloud sandboxing is billed based on usage. For more information, see [AUTOTITLE](/copilot/concepts/security-governance-and-network-settings/about-cloud-sandboxes).

## Local sandboxing

Local sandboxing lets {% data variables.product.prodname_copilot_short %} run in a sandboxed environment directly on your machine, with restricted access to your filesystem, network connectivity, and system capabilities. You can configure local sandboxing in {% data variables.copilot.copilot_cli_short %} or the {% data variables.copilot.github_copilot_app %}.

Local sandboxing is turned off by default. Until you enable it, the shell commands that {% data variables.product.prodname_copilot_short %} runs execute directly on your machine with the same access as your user account: they can read, write, and delete wherever you can, reach any network your machine can reach, and use your credentials without restriction. Enabling local sandboxing constrains this access to a policy that you control.

### How local sandboxing works

Local sandboxing is powered by Microsoft eXecution Container (MXC), a cross-platform technology that provides a common interface to the isolation mechanisms available on each operating system. {% data variables.product.prodname_copilot_short %} declares the sandbox policy it wants to enforce—which paths are readable or writable, whether network access is allowed, and so on—and MXC applies that policy using the appropriate isolation backend for your operating system.

Isolation technologies exist on a spectrum, from strong isolation such as full hypervisors or containers, to lighter-weight isolation such as OS-level process and filesystem containment. Local sandboxing currently sits at the lighter-weight end of this spectrum: it restricts what a process can read, write, and reach on the network, but it does not run your commands inside a separate virtual machine or container. If you want to evaluate whether this level of isolation meets your security requirements, see the [microsoft/mxc repository](https://github.com/microsoft/mxc?utm_source=local-sandboxing-docs-microsoft-mxc-repo&utm_medium=docs&utm_campaign=universe-2026) for implementation details.

For more information, see [AUTOTITLE](/copilot/concepts/security-governance-and-network-settings/understanding-local-sandboxing).

### Enabling local sandboxing

To enable local sandboxing inside a {% data variables.copilot.copilot_cli_short %} session, run:

```shell copy
/sandbox enable
```

In {% data variables.copilot.copilot_cli_short %}, {% data variables.product.prodname_copilot_short %} continues to use local sandboxing, including in future sessions, until you run `/sandbox disable` to disable it.

In the {% data variables.copilot.github_copilot_app %}, you turn sandboxing on or off for the current session by entering `/sandbox on` or `/sandbox off`, or from the session's menu. Unlike in {% data variables.copilot.copilot_cli_short %}, this doesn't change the default for other sessions. To sandbox new sessions by default, turn on **Sandbox new sessions** in the settings for the repository or folder.

After you enable local sandboxing, the commands and tools that an agent runs on your behalf run inside an operating-system-level sandbox that limits their access to your system. These include shell commands, file search, and, by default, any local MCP and language (LSP) servers.

If enterprise managed settings require sandboxing, ordinary settings and startup options cannot turn it off. If the effective policy permits sandbox bypass, you can still disable sandboxing for the rest of the current session, either from a bypass permission prompt or with the `/sandbox` command (`/sandbox disable` in {% data variables.copilot.copilot_cli_short %}, or `/sandbox off` in the {% data variables.copilot.github_copilot_app_short %}). This does not change the saved policy.

{% data variables.product.prodname_copilot_short %} has its own built-in tools for viewing, creating, and editing files. These are different from shell commands, such as `sed`, that can also change files. In both {% data variables.copilot.copilot_cli_short %} and the {% data variables.copilot.github_copilot_app_short %}, the built-in file tools run inside {% data variables.product.prodname_copilot_short %} itself, which is not sandboxed. This means the operating system sandbox cannot restrict what these tools do. Instead, the built-in tools check the sandbox policy themselves and follow your configured settings on a best-effort basis.

For more information about enabling local sandboxing in {% data variables.copilot.copilot_cli_short %} and the {% data variables.copilot.github_copilot_app_short %}, see [AUTOTITLE](/copilot/how-tos/cloud-and-local-sandboxes/using-local-sandboxing).

### Configuring local sandboxing

You can use the default local sandboxing behavior, or modify what {% data variables.product.prodname_copilot_short %} can access. The available controls depend on the surface you use.

In {% data variables.copilot.copilot_cli_short %}, you can control several dimensions of access:

* **Filesystem**: Grant read-only or read/write access to specific paths, or deny paths.
* **Network**: Control outbound internet access and local network access, or allow and deny specific hosts. The restrictions available depend on your operating system.
* **Credentials**: Enable Git and {% data variables.product.prodname_cli %} (`gh`) authentication, or mask additional environment variables. Sandboxed tools receive placeholders, and a local proxy supplies the real credentials only to approved HTTPS destinations.
* **Subprocesses**: Choose whether local MCP servers and language servers also run inside the sandbox. Remote MCP servers are never sandboxed.
* **Keychain (macOS)**: Choose whether the system keychain is reachable from inside the sandbox.
* **Per-command exceptions**: Allow or prevent individual commands from running outside the sandbox when they need broader access.

In the {% data variables.copilot.github_copilot_app %}, the settings for each repository or folder expose a subset of these controls:

* **Filesystem**: Grant additional read-only or read/write access to specific paths, or deny paths.
* **Network**: Allow or block outbound internet and local network access.
* **Credentials**: Choose whether your Git and {% data variables.product.prodname_cli %} credentials are available inside the sandbox.

The app can also ask you to approve an individual command to run outside the sandbox. You cannot configure whether bypass requests are allowed in the app's settings. For more information about configuring local sandboxing in the app or CLI, see [AUTOTITLE](/copilot/how-tos/cloud-and-local-sandboxes/configuring-local-sandbox-settings).

### Cross-platform support

Local sandboxing is available on macOS, on Linux, and on recent Windows 11 builds. Each operating system uses a different isolation backend, so the requirements are different:

* **macOS** uses the Seatbelt backend. {% data variables.product.prodname_copilot_short %} applies a process-scoped profile to each sandboxed command. Use macOS 15 (Sequoia) or later. {% data variables.product.prodname_copilot_short %} does not block an older macOS, but the backend is not tested there.
* **Linux** uses the bubblewrap backend. Install bubblewrap 0.5.0 or later, and make sure `bwrap` is on your `PATH`. If {% data variables.product.prodname_copilot_short %} reports that your `bwrap` is too old, upgrade the package. When the sandbox policy permits outbound traffic, you must also have:
  * `slirp4netns` on your `PATH`.
  * `unshare` and `nsenter` from util-linux 2.35 or later, with `--map-current-user` and `--keep-caps` support.
  * `iptables`, `ip6tables`, and their restore binaries. Use the `nf_tables` backend. The legacy backend also operates, but only if you can write to `/run/xtables.lock`.
  * Access to `/dev/net/tun`.
* **Windows** requires a recent Windows 11 update that supports sandboxing. Support for features such as denied paths, localhost connections, and proxying also depends on your Windows version. If your host cannot support a requested feature, {% data variables.product.prodname_copilot_short %} reports the requirement instead of running the command with weaker restrictions. See [Windows update information for Copilot sandboxing](https://aka.ms/ghcp-sandbox-os-support).

#### Proxy support

In {% data variables.copilot.copilot_cli_short %}, host rules and HTTP proxy settings use a built-in local proxy. Their enforcement differs by operating system:

* **macOS and Linux**: The sandbox restricts outbound connections to the local proxy. Programs that ignore proxy settings cannot connect directly instead. The Linux requirements for outbound traffic listed in [Cross-platform support](#cross-platform-support) also apply when you configure a proxy.
* **Windows**: Proxying and host rules require a supported Windows version and **Allow local network** to be turned on. On Windows, the sandbox relies on programs honoring the proxy settings. As a result, these controls do not provide the same protection against direct connections as on macOS and Linux.

On Linux, bubblewrap cannot control local network access independently for spawned processes, including shell commands and local MCP or LSP servers. The local network setting still applies to in-process operations, such as web requests and remote MCP connections, in both the CLI and the app.

#### If your host does not support local sandboxing

In {% data variables.copilot.copilot_cli_short %}, a saved user preference to enable sandboxing is turned off for the current session if the host does not support it. A notice explains that shell commands and services will run without a sandbox. Your saved `sandbox.enabled` setting remains unchanged. Running `/sandbox enable` on an unsupported host is refused.

Enterprise settings can change this behavior. On an unsupported host, a server-managed request to enable sandboxing is declined unless effective managed settings also set `sandbox.failIfUnavailable` to `true`. Device-managed settings can require sandboxing even on an unsupported host. Commands and services that require sandboxing then fail rather than running without it. When effective managed settings set both `sandbox.enabled` and `sandbox.failIfUnavailable` to `true`, the CLI blocks model requests and tool execution for the session if it cannot enforce sandboxing. These requirements can come from server-managed settings, device-managed settings, or a combination of both.

For the {% data variables.copilot.github_copilot_app %}, on a host that does not support local sandboxing, a session configured to use local sandboxing may start normally, but shell commands and other sandboxed processes fail when {% data variables.product.prodname_copilot_short %} attempts to launch them. The {% data variables.copilot.github_copilot_app %} preserves the saved preference, and the failed operation reports that sandboxing is not supported on the platform. Device-managed settings may require this fail-closed behavior and can block model and tool execution.

### Enterprise policy enforcement

Enterprises can require local sandboxing and enforce its configuration through server-managed, MDM-managed, or file-based managed settings. See [AUTOTITLE](/copilot/how-tos/administer-copilot/manage-for-enterprise/use-managed-settings/get-started).

Managed settings apply in both {% data variables.copilot.copilot_cli_short %} and the {% data variables.copilot.github_copilot_app %}. If your organization manages sandbox settings, you may not be able to change some of them, or turn sandboxing off. If {% data variables.product.prodname_copilot_short %} can't confirm these settings, for example because it can't read the policy, it may keep sandboxing on until it can. In the {% data variables.copilot.github_copilot_app_short %}, the session shows when sandboxing is required by managed policy.

## Authentication and access

Sandboxing uses your existing {% data variables.product.prodname_copilot_short %} authentication. If you can sign in to {% data variables.copilot.copilot_cli_short %} or the {% data variables.copilot.github_copilot_app %} and have access to {% data variables.product.prodname_copilot_short %}, you don't need to configure separate authentication for the sandboxing options available in that surface. You don't need to configure a separate cloud provider, manage API keys, or set up infrastructure.

## Billing

Local sandboxing is included in the standard {% data variables.product.prodname_copilot %} seat at no additional cost.

## Further reading

* [AUTOTITLE](/copilot/concepts/copilot-surfaces/copilot-cli)
* [AUTOTITLE](/copilot/how-tos/cloud-and-local-sandboxes/using-local-sandboxing)
* [AUTOTITLE](/copilot/how-tos/cloud-and-local-sandboxes/configuring-local-sandbox-settings)
* [AUTOTITLE](/copilot/concepts/security-governance-and-network-settings/about-cloud-sandboxes)
