import { describe, expect, test } from 'vitest'

import { formatRestData } from '@/rest/scripts/utils/sync'
import type Operation from '@/rest/scripts/utils/operation'

function makeOperation(category: string, subcategory: string): Operation {
  return {
    verb: 'get',
    requestPath: `/${category}/${subcategory}`,
    category,
    subcategory,
  } as unknown as Operation
}

describe('formatRestData', () => {
  test('groups operations by category and subcategory', async () => {
    const data = await formatRestData([
      makeOperation('actions', 'secrets'),
      makeOperation('actions', 'actions'),
      makeOperation('code-scanning', 'alerts'),
    ])

    expect(Object.keys(data)).toEqual(['actions', 'code-scanning'])
    expect(Object.keys(data.actions)).toEqual(['actions', 'secrets'])
  })

  test('rejects category and subcategory names that are not safe file names', async () => {
    await expect(formatRestData([makeOperation('../escape', 'alerts')])).rejects.toThrow(
      "Invalid REST category for GET /../escape/alerts: '../escape'",
    )
    await expect(formatRestData([makeOperation('actions', 'a/b')])).rejects.toThrow(
      "Invalid REST subcategory for GET /actions/a/b: 'a/b'",
    )
  })
})
