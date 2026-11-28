# TOPOLOGY (from the venue photos):  WE fiber ONT/router  ->  MikroTik (router + hotspot + RADIUS client)  ->  TP-Link EAP225 v4 ceiling AP (Omada, standalone AP mode; PoE 802.3af or 24V passive)
#  * Plug the TP-Link AP into a MikroTik LAN port (same bridge as the hotspot) — NEVER into the WE router.
#  * Switch OFF Wi-Fi on the WE ONT, and put it in bridge mode if possible (else accept double NAT). Any other SSID that reaches the internet = free bypass.
#  * The AP only bridges (client MACs stay visible); the hotspot / RADIUS decision happens on the MikroTik. The AP's SSID must be open (no shared password).
# RouterOS 7 sketch — adapt interface names / addresses. Run once, then test with a phone.
/radius add service=hotspot address=RADIUS_SERVER_IP secret=CHANGE_ME_SHARED_SECRET timeout=3s
/ip hotspot profile set [find default=yes] use-radius=yes radius-accounting=yes login-by=mac,http-pap mac-auth-mode=mac-as-username radius-interim-update=5m
# Walled garden: customer app (QR/registration/payment) must open BEFORE internet is granted
/ip hotspot walled-garden add dst-host=YOUR-CUSTOMER-APP-HOST
/ip hotspot walled-garden add dst-host=*.supabase.co
/ip hotspot walled-garden add dst-host=accept.paymob.com
# Login page: edit hotspot/login.html to redirect to  https://YOUR-CUSTOMER-APP-HOST/?mac=$(mac)
# REST API user for the radius-sweep cron (least privilege)
/user group add name=sweeper policy=read,write,api,rest-api,!local,!telnet,!ssh,!ftp,!reboot,!policy,!test,!winbox,!password,!web,!sniff,!sensitive
/user add name=sweeper group=sweeper password=CHANGE_ME

# ---- 2026 additions (verify each on your RouterOS 7 version before relying on it) -------------------------------
# RFC 8910: advertise the Captive Portal API to every phone through DHCP option 114 (must be an https URL with a valid certificate)
/ip dhcp-server option add name=captive-portal code=114 value="'https://GATEWAY-HOST/captive-api'"
/ip dhcp-server network set [find] dhcp-option=captive-portal
# WPA3 / OWE (Wi-Fi Enhanced Open): ONLY for the MikroTik's own radio — most TP-Link EAP models do not support OWE, so keep their SSID open.
# /interface wifi security add name=owe authentication-types=owe
# /interface wifi set [find] security=owe     # keep an open-transition SSID only if old phones must be supported
