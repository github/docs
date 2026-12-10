import { describe, expect, it } from 'vitest'

import { getBodyParams, type Schema } from '@/rest/scripts/utils/get-body-params'

async function renderSupportedValues(values: string[]): Promise<string> {
  const schema: Schema = {
    type: 'object',
    properties: {
      events: {
        type: 'array',
        description: 'Events.',
        items: { type: 'string', enum: values },
      },
    },
  }
  const params = await getBodyParams(schema, false)
  return params[0].description
}

describe('getBodyParams supported values rendering', () => {
  it('renders each enum value as inline code', async () => {
    const description = await renderSupportedValues(['push', 'pull_request'])
    expect(description).toContain(
      'Supported values are: <code>push</code>, <code>pull_request</code>',
    )
  })

  it('keeps angle brackets and asterisks inside the code element', async () => {
    const description = await renderSupportedValues(['refs/<branch>', '*', 'reactions-*'])
    expect(description).toContain(
      'Supported values are: <code>refs/&#x3C;branch></code>, <code>*</code>, <code>reactions-*</code>',
    )
    expect(description).not.toContain('<branch>')
    expect(description).not.toContain('<em>')
  })

  it('keeps backticks inside one code element per value', async () => {
    const description = await renderSupportedValues(['before`after', 'ready', '`edge`', ' padded '])
    expect(description).toContain(
      'Supported values are: <code>before`after</code>, <code>ready</code>, <code>`edge`</code>, <code> padded </code>',
    )
  })

  it('formats null enum members instead of throwing', async () => {
    const description = await renderSupportedValues(['open', null] as unknown as string[])
    expect(description).toContain('Supported values are: <code>open</code>, <code>null</code>')
  })
})
