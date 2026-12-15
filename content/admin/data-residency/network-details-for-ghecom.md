---
title: Network details for GHE.com
shortTitle: Network details
intro: 'Ensure client systems can access your resources on {% data variables.enterprise.data_residency_site %}.'
versions:
  ghec: '*'
redirect_from:
  - /early-access/admin/preview-of-data-residency-for-github-enterprise/network-access-to-resources-on-ghecom
  - /early-access/admin/private-ga-of-data-residency-for-github-enterprise-cloud/network-access-to-resources-on-ghecom
  - /early-access/admin/data-residency-for-github-enterprise-cloud/network-access-to-resources-on-ghecom
category:
  - Get started with GitHub Enterprise
---

To access your enterprise on {% data variables.enterprise.data_residency_site %}, client systems must:

* Trust {% data variables.product.github %}'s SSH key fingerprints
* Have access to {% data variables.product.github %}'s hostnames and IP addresses

## {% data variables.product.github %}'s SSH key fingerprints

To find these details, use the `/meta` API endpoint for your instance. For example, using the {% data variables.product.prodname_cli %}:

```shell
gh api /meta --hostname octocorp.ghe.com
```

For more information, see [AUTOTITLE](/rest/meta/meta).

## Using SSH with {% data variables.enterprise.data_residency_site %}

To clone a repository using Git over SSH from `{% data variables.enterprise.data_residency_domain %}`, where SUBDOMAIN is your enterprise's dedicated subdomain on {% data variables.enterprise.data_residency_site %}, use the SUBDOMAIN as the SSH username instead of `git`.

```shell
git clone SUBDOMAIN@SUBDOMAIN.ghe.com:OWNER/REPO.git
```

## {% data variables.product.github %}'s hostnames

* `*.{% data variables.enterprise.data_residency_domain %}`, where SUBDOMAIN is your enterprise's dedicated subdomain on {% data variables.enterprise.data_residency_site %}
* `*.pages.{% data variables.enterprise.data_residency_domain %}`
* `*.actions.{% data variables.enterprise.data_residency_domain %}`
* `*.githubassets.com`
* `*.githubusercontent.com`
* `*.blob.core.windows.net`. If you cannot allow access to wildcard domains, see [Azure Blob Storage hostnames](#azure-blob-storage-hostnames).
* `auth.ghe.com`

### Azure Blob Storage hostnames

If you cannot allow access to `*.blob.core.windows.net`, use the `/meta` API endpoint for your enterprise to retrieve the complete list of client-facing Azure Blob Storage hostnames. For example, using the {% data variables.product.prodname_cli %}:

```shell
gh api /meta --hostname octocorp.ghe.com --jq '.domains.storage[]'
```

Allow access to every hostname returned in `domains.storage`. The list is specific to your enterprise and {% data variables.product.company_short %} keeps it up to date as network requirements change.

For more information about the `/meta` endpoint, see [AUTOTITLE](/rest/meta/meta#get-github-meta-information).

> [!NOTE]
> If you stream audit logs to your own Azure Blob Storage destination, you must allow access to that destination separately.

## {% data variables.product.github %}'s IP addresses

{% data variables.product.company_short %}'s IP address ranges for enterprises on {% data variables.enterprise.data_residency_site %} depend on your chosen region.

### Australia

| Ranges for egress traffic | Ranges for ingress traffic |
|--------------------------|---------------------------|
| 20.5.34.240/28           | 4.237.73.192/28           |
| 20.5.146.128/28          | 20.5.226.112/28           |
| 68.218.155.16/28         | 20.248.163.176/28         |

### Brazil

| Ranges for egress traffic | Ranges for ingress traffic |
| ------------------------- | -------------------------- |
| 20.195.204.32/28 | 74.163.242.32/28 |
| 4.203.104.176/28 | 191.235.201.0/28 |
| 74.163.242.16/28 | 4.228.219.192/28 |
| 51.59.49.16/28 | {% octicon "dash" aria-label="No additional ingress range" %} |
| 51.59.49.32/28 | {% octicon "dash" aria-label="No additional ingress range" %} |
| 51.59.25.0/28 | {% octicon "dash" aria-label="No additional ingress range" %} |

### The EU

| Ranges for egress traffic | Ranges for ingress traffic |
|--------------------------|---------------------------|
| 108.143.221.96/28        | 108.143.197.176/28        |
| 20.61.46.32/28           | 20.123.213.96/28          |
| 20.224.62.160/28         | 20.224.46.144/28          |
| 51.12.252.16/28          | 20.240.194.240/28         |
| 74.241.131.48/28         | 20.240.220.192/28         |
| 20.240.211.176/28        | 20.240.211.208/28         |

### India

| Ranges for egress traffic | Ranges for ingress traffic |
| ------------------------- | -------------------------- |
| 4.213.227.224/28 | 98.70.78.64/28 |
| 4.188.85.112/28 | 20.198.22.80/28 |
| 98.70.88.128/28 | 98.70.64.80/28 |
| 4.213.10.80/28 | {% octicon "dash" aria-label="No additional ingress range" %} |
| 4.186.74.32/28 | {% octicon "dash" aria-label="No additional ingress range" %} |
| 4.186.74.48/28 | {% octicon "dash" aria-label="No additional ingress range" %} |

### Japan

| Ranges for egress traffic | Ranges for ingress traffic |
|--------------------------|-----------------------------|
| 74.226.88.192/28         | 74.226.88.240/28            |
| 40.81.180.112/28         | 40.81.176.224/28            |
| 4.190.169.192/28         | 4.190.169.240/28            |

### US

| Ranges for egress traffic | Ranges for ingress traffic |
|--------------------------|---------------------------|
| 20.221.76.128/28         | 74.249.180.192/28         |
| 135.233.115.208/28       | 48.214.149.96/28          |
| 20.118.27.192/28         | 172.202.123.176/28        |

## {% data variables.product.prodname_copilot %}

Most {% data variables.product.prodname_copilot %} services require access to your enterprise's subdomain on {% data variables.enterprise.data_residency_site %} and its subdomains. For more information, see [AUTOTITLE](/copilot/reference/copilot-allowlist-reference#copilot-on-ghecom).

## Supported regions for Azure private networking

{% data variables.product.company_short %} deploys your runners in the same Azure region as the subnet you connect them to. Because of this, your subnet must be in one of the supported regions. If you use Azure private networking for {% data variables.product.company_short %}-hosted runners, the supported Azure regions on {% data variables.enterprise.data_residency_site %} differ from those on {% data variables.product.prodname_dotcom_the_website %}.

### Supported regions in Australia

| Runner type | Supported regions |
| ----------- | ----------------- |
| x64 | `australiaeast`, `australiacentral` |
| arm64 | `australiaeast`, `australiacentral` |
| GPU | `australiaeast`, `australiacentral` |

### Supported regions in Brazil

| Runner type | Supported regions |
| ----------- | ----------------- |
| x64 | `brazilsouth` |
| arm64 | `brazilsouth` |
| GPU | `brazilsouth` |

### Supported regions in the EU

| Runner type | Supported regions |
| ----------- | ----------------- |
| x64 | `francecentral`, `swedencentral` |
| arm64 | `francecentral` |
| GPU | `italynorth`, `swedencentral` |

### Supported regions in India

| Runner type | Supported regions |
| ----------- | ----------------- |
| x64 | `centralindia`, `southindia` |
| arm64 | `centralindia` |
| GPU | `centralindia`, `southindia` |

### Supported regions in Japan

| Runner type | Supported regions |
| ----------- | ----------------- |
| x64 | `japaneast`, `japanwest` |
| arm64 | `japaneast`, `japanwest` |
| GPU | `japaneast` |

### Supported regions in the US

| Runner type | Supported regions |
| ----------- | ----------------- |
| x64 | `centralus`, `eastus2`, `westus3` |
| arm64 | `centralus`, `eastus2`, `westus3` |
| GPU | `centralus`, `eastus2`, `westus3` |

### IP ranges for Azure private networking

#### Australia

Actions IPs:
* 4.147.140.77
* 20.53.114.78

Australia region:
* 4.237.73.144/28
* 4.237.73.192/28
* 20.5.226.96/28
* 20.5.226.112/28
* 20.248.163.160/28
* 20.248.163.176/28

#### Brazil

Actions IPs:
* 4.203.3.201

Brazil region:
* 74.163.242.32/28
* 74.163.90.112/28
* 191.235.201.0/28
* 191.233.3.64/28
* 4.228.219.192/28
* 4.228.67.208/28

#### EU

Actions IPs:
* 74.241.192.231
* 20.4.161.108
* 74.241.204.117
* 20.31.193.160

EU region:
* 108.143.197.176/28
* 108.143.197.160/28
* 20.123.213.96/28
* 20.123.214.144/28
* 20.224.46.144/28
* 20.224.46.160/28
* 20.240.194.240/28
* 20.240.194.224/28
* 20.240.220.192/28
* 20.240.220.176/28
* 20.240.211.208/28
* 20.240.211.224/28

#### India

Actions IPs:
* 20.235.213.174

India region:
* 98.70.78.64/28
* 98.70.60.96/28
* 20.198.22.80/28
* 20.197.34.48/28
* 98.70.64.80/28
* 20.40.62.208/28

#### Japan

Actions IPs:
* 20.63.233.164
* 172.192.153.164

Japan region:
* 74.226.88.240/28
* 74.226.88.224/28
* 40.81.176.224/28
* 40.81.178.160/28
* 4.190.169.240/28
* 4.190.170.0/28

#### Required for all regions

* `Storage` service tag
* Communication requirements for github.com
  * 192.30.252.0/22
  * 185.199.108.0/22
  * 140.82.112.0/20
  * 143.55.64.0/20
  * 20.201.28.151/32
  * 20.205.243.166/32
  * 20.87.245.0/32
  * 4.237.22.38/32
  * 20.207.73.82/32
  * 20.27.177.113/32
  * 20.200.245.247/32
  * 20.175.192.147/32
  * 20.233.83.145/32
  * 20.29.134.23/32
  * 20.199.39.232/32
  * 20.217.135.5/32
  * 4.225.11.198/32
  * 4.208.26.197/32
  * 20.26.156.215/32

### Domains for Azure private networking

#### Required for all regions

* `*.<TENANT>.ghe.com`
* `<TENANT>.ghe.com`
* `github.com`
* `*.githubusercontent.com`
* `*.blob.core.windows.net`. To allow access only to the hostnames used by your enterprise, see [Azure Blob Storage hostnames](#azure-blob-storage-hostnames).
* `*.web.core.windows.net`

### OAuth callback URL for connecting an Azure subscription for billing

When you connect or update an Azure subscription for billing, you must allow access to the following URL:

* `https://github.com/enterprises/oauth_callback`

This URL is required during the OAuth authentication flow that occurs when:

* Connecting an Azure subscription to your enterprise for the first time
* Changing or updating an existing Azure subscription connection

> [!IMPORTANT]
> * The URL must be allowed with all query parameters, for example `https://github.com/enterprises/oauth_callback?code=...`
> * After the Azure subscription is successfully connected and the subscription ID is stored, you can remove this URL from your allowlist
> * To change or update your Azure subscription, you must add the URL back to your allowlist

The OAuth flow works as follows:

1. The user starts the connection process on `SUBDOMAIN.ghe.com`
1. Azure redirects to `https://github.com/enterprises/oauth_callback` to complete the OAuth flow
1. The system redirects back to `SUBDOMAIN.ghe.com` to finalize the connection

## IP ranges for {% data variables.product.prodname_importer_proper_name %}

If you're running a migration to your enterprise with {% data variables.product.prodname_importer_proper_name %}, you may need to add certain ranges to an IP allow list. See [AUTOTITLE](/migrations/using-github-enterprise-importer/migrating-between-github-products/managing-access-for-a-migration-between-github-products#configuring-ip-allow-lists-for-migrations).
