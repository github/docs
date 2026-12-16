import { escape } from 'lodash-es'

import type { Context } from '@/types'
import { liquid } from '@/content-render/index'

// layout.html outputs titles as HTML text and inside title attributes.
export async function renderTitle(rawTitle: string, context?: Context): Promise<string> {
  return escape(rawTitle.includes('{') ? await liquid.parseAndRender(rawTitle, context) : rawTitle)
}
