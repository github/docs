import type { TagToken, Context as LiquidContext, Liquid, Emitter, TopLevelToken } from 'liquidjs'
import { fastTextOnly } from '@/content-render/unified/text-only'
import { toCodeSpan } from '@/content-render/lib/to-code-span'
import { renderContent } from '@/content-render/index'
import type { Context } from '@/types'
import type { Parameter, BodyParameter, ChildParameter, StatusCode } from '@/rest/components/types'
import { createLogger } from '@/observability/logger'

const logger = createLogger('article-api/liquid-renderers/rest-tags')

// Templates render REST parameters with {% rest_parameter param %}.
export class RestParameter {
  private paramName: string

  constructor(
    token: TagToken,
    remainTokens: TopLevelToken[],
    liquid: Liquid,
    private liquidContext?: LiquidContext,
  ) {
    this.paramName = token.args.trim()
  }

  async render(ctx: LiquidContext, emitter: Emitter): Promise<void> {
    const param = ctx.get([this.paramName]) as Parameter
    const context = ctx.get(['context']) as Context

    if (!param) {
      emitter.write('')
      return
    }

    const lines: string[] = []
    const required = param.required ? ' (required)' : ''
    const type = Array.isArray(param.schema?.type)
      ? param.schema.type.join(' or ')
      : param.schema?.type || 'string'

    lines.push(`- **\`${param.name}\`** (${type})${required}`)

    if (param.description) {
      const description = await htmlToMarkdown(param.description, context)
      lines.push(indentLines(description, '  '))
    }

    if (param.schema?.default !== undefined) {
      lines.push(`  Default: \`${param.schema.default}\``)
    }

    if (param.schema?.enum && param.schema.enum.length > 0) {
      lines.push(`  Can be one of: ${param.schema.enum.map((v) => `\`${v}\``).join(', ')}`)
    }

    emitter.write(lines.join('\n'))
  }
}

// Templates render REST body parameters with {% rest_body_parameter param indent %}.
export class RestBodyParameter {
  constructor(
    token: TagToken,
    remainTokens: TopLevelToken[],
    liquid: Liquid,
    private liquidContext?: LiquidContext,
  ) {
    const args = token.args.trim().split(/\s+/)
    this.param = args[0]
    this.indent = args[1] ? parseInt(args[1]) : 0
  }

  private param: string
  private indent: number

  async render(ctx: LiquidContext, emitter: Emitter): Promise<void> {
    const param = ctx.get([this.param]) as BodyParameter
    const context = ctx.get(['context']) as Context
    const indent = this.indent

    if (!param) {
      emitter.write('')
      return
    }

    const lines: string[] = []
    const prefix = '  '.repeat(indent)
    const required = param.isRequired ? ' (required)' : ''
    const type = param.type || 'string'

    lines.push(`${prefix}- **\`${param.name}\`** (${type})${required}`)

    if (param.description) {
      const description = await htmlToMarkdown(param.description, context)
      lines.push(indentLines(description, `${prefix}  `))
    }

    if (param.default !== undefined) {
      lines.push(`${prefix}  Default: \`${param.default}\``)
    }

    if (param.enum && param.enum.length > 0) {
      lines.push(`${prefix}  Can be one of: ${param.enum.map((v) => `\`${v}\``).join(', ')}`)
    }

    if (param.childParamsGroups && param.childParamsGroups.length > 0) {
      for (const childGroup of param.childParamsGroups) {
        lines.push(await renderChildParameter(childGroup, context, indent + 1))
      }
    }

    emitter.write(lines.join('\n'))
  }
}

// Templates render REST status codes with {% rest_status_code statusCode %}.
export class RestStatusCode {
  private statusCodeName: string

  constructor(
    token: TagToken,
    remainTokens: TopLevelToken[],
    liquid: Liquid,
    private liquidContext?: LiquidContext,
  ) {
    this.statusCodeName = token.args.trim()
  }

  async render(ctx: LiquidContext, emitter: Emitter): Promise<void> {
    const statusCode = ctx.get([this.statusCodeName]) as StatusCode
    const context = ctx.get(['context']) as Context

    if (!statusCode) {
      emitter.write('')
      return
    }

    const lines: string[] = []

    if (statusCode.description) {
      const description = await htmlToMarkdown(statusCode.description, context)
      lines.push(`- **${statusCode.httpStatusCode}**`)
      if (description.trim()) {
        lines.push(`  ${description.trim()}`)
      }
    } else {
      lines.push(`- **${statusCode.httpStatusCode}**`)
    }

    emitter.write(lines.join('\n'))
  }
}

async function renderChildParameter(
  param: ChildParameter,
  context: Context,
  indent: number,
): Promise<string> {
  const lines: string[] = []
  const prefix = '  '.repeat(indent)
  const required = param.isRequired ? ' (required)' : ''
  const type = param.type || 'string'

  lines.push(`${prefix}- **\`${param.name}\`** (${type})${required}`)

  if (param.description) {
    const description = await htmlToMarkdown(param.description, context)
    lines.push(indentLines(description, `${prefix}  `))
  }

  if (param.default !== undefined) {
    lines.push(`${prefix}  Default: \`${param.default}\``)
  }

  if (param.enum && param.enum.length > 0) {
    lines.push(`${prefix}  Can be one of: ${param.enum.map((v: string) => `\`${v}\``).join(', ')}`)
  }

  if (param.childParamsGroups && param.childParamsGroups.length > 0) {
    for (const child of param.childParamsGroups) {
      lines.push(await renderChildParameter(child, context, indent + 1))
    }
  }

  return lines.join('\n')
}

// Description text keeps newlines between blocks, and a column-0 line after a blank line ends the list item.
function indentLines(text: string, indent: string): string {
  return text
    .split('\n')
    .map((line) => (line.trim() ? `${indent}${line}` : ''))
    .join('\n')
}

// Tag stripping drops inline code formatting, and Markdown renderers then hide
// decoded text such as <branch name> as an HTML tag. Keep it as a code span.
// <code>refs/heads/&#x3C;branch name></code> becomes `refs/heads/&#x3C;branch name>`.
// Matching whole <pre> elements first leaves code blocks unchanged.
const PRE_OR_INLINE_CODE_RE = /<pre[\s>][\s\S]*?<\/pre>|<code>([^<\n]+)<\/code>/g

function htmlToText(html: string): string {
  return fastTextOnly(
    html.replace(PRE_OR_INLINE_CODE_RE, (match, code?: string) =>
      code === undefined ? match : toCodeSpan(code),
    ),
  )
}

async function htmlToMarkdown(html: string, context: Context): Promise<string> {
  if (!html) return ''

  try {
    const rendered = await renderContent(html, context, { textOnly: false })
    return htmlToText(rendered)
  } catch (error) {
    logger.error('Failed to render HTML content to markdown in REST tag', {
      error,
      html: html.substring(0, 100), // Log 100 characters for rendering context.
      contextInfo: context && context.page ? { page: context.page.relativePath } : undefined,
    })
    // Re-throw outside production to expose rendering failures during development.
    if (process.env.NODE_ENV !== 'production') {
      throw error
    }
    return htmlToText(html)
  }
}

export const restTags = {
  rest_parameter: RestParameter,
  rest_body_parameter: RestBodyParameter,
  rest_status_code: RestStatusCode,
}
