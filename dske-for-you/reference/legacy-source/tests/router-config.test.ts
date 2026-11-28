import { test } from 'node:test';
import assert from 'node:assert/strict';

const load = async () => (await import('../scripts/make-router-config.mjs' as string)).buildRouterConfig as (o: any) => any;
const base = { appHost: 'app.example.com', computerMac: 'AA:BB:CC:11:22:33', apMac: '30-68-93-d1-c0-c2' };

test('router config: complete, no placeholders, consistent addresses, secrets generated and different', async () => {
  const build = await load(); const r = build({ ...base, gatewayHost: 'gw.example.com' });
  for (const text of [r.rsc, r.loginHtml, r.radiusClient, r.gatewayEnv]) assert.ok(!/CHANGE_ME|undefined|null|RADIUS_SERVER_IP|YOUR-CUSTOMER/.test(text.replace('YOUR-PROJECT', '')), 'placeholder left');
  const { radiusSecret, cloudSecret, sweeperPass } = r.secrets;
  assert.equal(new Set([radiusSecret, cloudSecret, sweeperPass]).size, 3);
  assert.ok([radiusSecret, cloudSecret, sweeperPass].every((s) => /^[A-Za-z0-9_-]{16,}$/.test(s)));
  assert.ok(r.rsc.includes(`secret=${radiusSecret}`) && r.radiusClient.includes(`secret = ${radiusSecret}`));            // router == FreeRADIUS
  assert.ok(r.gatewayEnv.includes(`MIKROTIK_PASS=${sweeperPass}`) && r.rsc.includes(`password=${sweeperPass}`));            // gateway == router user
  assert.ok(r.gatewayEnv.includes(`RADIUS_SECRET=${cloudSecret}`) && !r.rsc.includes(cloudSecret));                          // the cloud secret never goes to the router
  assert.ok(r.rsc.includes('address=192.168.88.10 secret=') && r.rsc.includes('/ip address add address=192.168.88.1/24'));
  assert.ok(r.gatewayEnv.includes('MIKROTIK_URL=http://192.168.88.1:8080'));
  assert.ok(r.rsc.includes('/ip service set www port=8080 address=192.168.88.10/32'));                                      // REST only for the venue computer
  assert.match(r.rsc, /name=sweeper policy=read,write,api,rest-api,/);                                                      // kicking a device needs write
  assert.ok(r.rsc.includes('mac-address=30:68:93:D1:C0:C2 type=bypassed'));                                                // AP is never hotspot-blocked
  assert.ok(r.rsc.includes('mac-address=AA:BB:CC:11:22:33 type=bypassed'));
  for (const h of ['app.example.com', '*.supabase.co', 'accept.paymob.com', 'gw.example.com']) assert.ok(r.rsc.includes(`dst-host=${h}`), h);
  assert.ok(r.rsc.includes("code=114 value=\"'https://gw.example.com/captive-api'\""));
  assert.ok(r.rsc.includes('in-interface=ether1 action=drop'));                                                              // nothing from WE reaches the router
  assert.equal((r.rsc.match(/interface bridge port add/g) ?? []).length, 4);
  assert.ok(r.loginHtml.includes('https://app.example.com/?mac=$(mac-esc)') && !/<script/i.test(r.loginHtml));
  assert.ok(!r.rsc.includes('code=114') || r.rsc.includes('dhcp-option=captive-portal'));
  assert.ok(!build(base).rsc.includes('code=114'));                                                                         // optional piece really optional
});

test('router config: secrets are random per run, but explicit ones are respected (repeatable)', async () => {
  const build = await load();
  assert.notEqual(build(base).secrets.radiusSecret, build(base).secrets.radiusSecret);
  const fixed = { radiusSecret: 'r'.repeat(20), cloudSecret: 'c'.repeat(32), sweeperPass: 's'.repeat(20) };
  assert.equal(build({ ...base, ...fixed }).rsc, build({ ...base, ...fixed }).rsc);
});

test('router config: rejects every unsafe or inconsistent input (including script injection)', async () => {
  const build = await load(); const bad = (o: object, re: RegExp) => assert.throws(() => build({ ...base, ...o }), re);
  bad({ appHost: 'https://app.example.com' }, /bare domain/); bad({ appHost: 'app.example.com/path' }, /bare domain/); bad({ appHost: '' }, /bare domain/);
  bad({ appHost: 'a.example.com"\n/system reset-configuration' }, /bare domain/); bad({ gatewayHost: 'x y.com' }, /gateway-host/);
  bad({ wan: 'ether1', lanPorts: ['ether1', 'ether2'] }, /WAN port/); bad({ lanPorts: ['ether2;reset'] }, /invalid port/); bad({ apPort: 'ether9' }, /ap-port/);
  bad({ lan: '192.168.88.1/16' }, /\/24/); bad({ lan: '8.8.8.1/24' }, /private/); bad({ lan: '999.1.1.1/24' }, /\/24/);
  bad({ computerIp: '10.9.9.9' }, /inside the LAN/); bad({ computerIp: '192.168.88.1' }, /inside the LAN/);
  bad({ apMac: 'zz' }, /ap-mac/); bad({ computerMac: '12:34' }, /computer-mac/);
  bad({ radiusSecret: 'short' }, /secrets/); bad({ sweeperPass: 'has space and ! chars........' }, /secrets/);
});

test('router config: every line is a RouterOS command, comment or guarded command; no dangerous commands', async () => {
  const r = (await load())({ ...base, gatewayHost: 'gw.example.com' });
  for (const line of r.rsc.split('\n')) {
    if (!line.trim()) continue;
    assert.match(line, /^(\/[a-z]|#|:do \{ \/[a-z])/, `unexpected line: ${line}`);
    assert.doesNotMatch(line, /reset-configuration|system reset|\/file remove|\/user remove|password=\s*$|export/i, line);
  }
  assert.ok(r.rsc.includes('Safe Mode'));
});
