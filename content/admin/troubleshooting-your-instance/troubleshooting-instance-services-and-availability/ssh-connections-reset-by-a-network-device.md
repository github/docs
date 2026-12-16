---
title: SSH connections reset by a network device
intro: 'Git operations over SSH can fail intermittently when a firewall, intrusion prevention system, or load balancer between your clients and {% data variables.location.product_location %} resets the connections. You can confirm where the connections are dropped, then change that device.'
versions:
  ghes: '*'
shortTitle: SSH connections reset
contentType: how-tos
category:
  - Troubleshoot your instance
---

## Symptoms

You may see one or more of these symptoms:

* Git operations over SSH fail intermittently with `Connection reset by peer` or `Failed getting banner`.
* Automation that opens many SSH connections fails, while interactive SSH mostly works.
* About 19 connections succeed, then the rest fail within 60 seconds.
* The failures continue when you connect to the IP address of the instance instead of its hostname.
* The `babeld` journal shows `Socket error: disconnected`, and `/var/log/haproxy.log` shows `babeld_ssh` connections ending with a `CD` (client disconnect) termination state.

## Causes

{% data variables.product.prodname_ghe_server %} does not limit SSH connections or reset valid ones, so a device in the network path is usually ending them.

* An intrusion detection or prevention system with SSH brute-force protection can treat automation as an attack. It resets connections after a threshold, often about 20 authentication events in 60 seconds.
* A load balancer can reset SSH connections because of idle timeouts, connection limits, or attack signatures applied to SSH traffic.

## Confirming the problem

1. SSH into the administrative shell. For more information, see [AUTOTITLE](/admin/administering-your-instance/administering-your-instance-from-the-command-line/accessing-the-administrative-shell-ssh).
1. Test SSH connections from the instance to itself.

   ```shell
   for i in {1..40}; do
     result=$(ssh -T -o ConnectTimeout=5 -o StrictHostKeyChecking=no git@127.0.0.1 2>&1)
     echo "[$i] exit=$? msg=$(echo "$result" | head -1)"
     sleep 1
   done
   ```

   All 40 connections should complete. A `Permission denied` message counts as complete. If a connection fails, stop and see [Contacting {% data variables.contact.github_support %}](#contacting-github-support).

1. Run the same test from an affected client, using the IP address of the instance rather than its hostname. Replace INSTANCE-IP-ADDRESS with the IP address of {% data variables.location.product_location %}.

   ```shell
   for i in {1..40}; do
     result=$(ssh -T -o ConnectTimeout=5 -o StrictHostKeyChecking=no git@INSTANCE-IP-ADDRESS 2>&1)
     echo "[$i] exit=$? msg=$(echo "$result" | head -1)"
     sleep 1
   done
   ```

   If connections start failing after a consistent number, a device in the network path is likely interfering.

1. On the instance, capture SSH traffic while you repeat the test from the client. When the test finishes, press <kbd>Ctrl</kbd>+<kbd>C</kbd> to stop the capture. The filter includes port 23, because SSH traffic from a load balancer that uses PROXY protocol arrives on that port.

   ```shell
   sudo tcpdump -n -w /data/user/tmp/ssh-capture.pcap 'port 22 or port 23' -c 10000
   ```

1. Copy `/data/user/tmp/ssh-capture.pcap` to a computer with `tshark` installed. In the directory containing the file, run the following commands to compare the time to live (TTL) of reset packets with normal traffic from the same source.

   ```shell
   tshark -r ssh-capture.pcap -Y "tcp.flags.reset==1" -T fields -e ip.src -e ip.ttl -e tcp.flags
   tshark -r ssh-capture.pcap -Y "tcp.flags.reset==0" -T fields -e ip.src -e ip.ttl | sort | uniq -c | sort -rn
   ```

   Resets with a TTL that does not match normal traffic from the same source come from a device in the network path.

1. Find the device by tracing the route from the affected client.

   ```shell
   traceroute -n -T -p 22 INSTANCE-IP-ADDRESS
   ```

   Subtract the TTL of the reset packets from the initial TTL to get the number of hops between the device and the instance. The initial TTL is commonly 64, 128, or 255. If you do not know it, infer it from normal traffic from the same source. Count that many hops back from the instance in the `traceroute` output. This assumes traffic takes the same route in both directions, so confirm with the device's own logs before you change it.

1. Optionally, corroborate the result with the HAProxy client abort ratio for each backend.

   ```shell
   for sock in /var/run/haproxy/haproxy*.sock; do
     echo "show stat" | sudo socat - UNIX-CONNECT:"$sock" 2>/dev/null
   done | awk -F, '/,BACKEND,/ && $8+0>0 { printf "%s mode=%s cli_abrt=%s stot=%s ratio=%.1f%%\n",$1,$76,$50,$8,$50*100/$8 }'
   ```

   For `tcp` backends such as `babeld_ssh`, a ratio above 5% is unusual, and above 15% points to a device in the network path. `http` backends normally see up to 15%. Ignore backends with fewer than 100 connections (`stot`). The counters are cumulative since HAProxy started, so they do not show when the problem happened.

## Resolving the problem

1. Only change your network if all of these are true. Otherwise, contact support as described below.

   * The test from the instance completed all 40 connections.
   * The test from the client failed after a consistent number of connections.
   * The reset packets have a TTL that does not match normal traffic.

1. Change the device that is resetting the connections, which you identified in [Confirming the problem](#confirming-the-problem).

   * For an intrusion detection or prevention system, exclude the IP address of the instance, or the source IP addresses of your automation, from the SSH brute-force signature.
   * For a load balancer, review the TCP profile, connection limits, and attack signature settings for SSH traffic. If it can log why it resets connections, turn that on.

1. Repeat the test from the affected client. All 40 connections should complete. The HAProxy ratio will not drop straight away, because its counters are cumulative.

## Contacting {% data variables.contact.github_support %}

If the test from the instance fails, the problem continues after you change your network, or you are unsure about any of these steps, contact {% data variables.contact.github_support %}. For more information, see [AUTOTITLE](/support/contacting-github-support/creating-a-support-ticket).

If you have already opened a ticket, attaching a support bundle helps {% data variables.contact.github_support %} diagnose the problem faster. For more information, see [AUTOTITLE](/support/contacting-github-support/providing-data-to-github-support).

## Further reading

* [AUTOTITLE](/admin/configuring-settings/configuring-network-settings/using-github-enterprise-server-with-a-load-balancer)
* [AUTOTITLE](/admin/monitoring-and-managing-your-instance/monitoring-your-instance/about-system-logs)
* [AUTOTITLE](/authentication/troubleshooting-ssh)
