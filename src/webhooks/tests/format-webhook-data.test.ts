import { describe, expect, test } from 'vitest'

import { formatWebhookData } from '@/webhooks/scripts/sync'
import type Webhook from '@/webhooks/scripts/webhook'

function makeWebhook(category: string, action: string | null): Webhook {
  return { category, action } as unknown as Webhook
}

describe('formatWebhookData', () => {
  test('groups webhooks by category and action', async () => {
    const created = makeWebhook('check_run', 'created')
    const ping = makeWebhook('ping', null)

    const data = await formatWebhookData([created, ping])

    expect(Object.keys(data).sort()).toEqual(['check_run', 'ping'])
    expect(data.check_run.created).toBe(created)
    expect(data.ping.default).toBe(ping)
  })

  test('rejects categories that are not safe file names', async () => {
    for (const category of ['../escape', 'check/run']) {
      await expect(formatWebhookData([makeWebhook(category, 'created')])).rejects.toThrow(
        `Invalid webhook category: '${category}'`,
      )
    }
  })
})
