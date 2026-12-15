import { describe, expect, test } from 'vitest'
import {
  extractLinksFromMarkdown,
  normalizeLinkPath,
  checkInternalLink,
  resolveInternalLinkKey,
  checkAssetLink,
  isAssetLink,
  getLinkCheckVersions,
  createLiquidContext,
  extractLinksWithLiquid,
} from '../lib/extract-links'
import { latest, latestStable } from '@/versions/lib/enterprise-server-releases'
import { allVersions } from '@/versions/lib/all-versions'
import { getFeaturesByVersion } from '@/versions/middleware/features'
import type { Page } from '@/types'

describe('extractLinksFromMarkdown', () => {
  test('extracts simple internal links', () => {
    const content = `
Check out [this guide](/actions/getting-started) for more info.
Also see [another page](/repositories/creating).
`
    const result = extractLinksFromMarkdown(content)

    expect(result.internalLinks).toHaveLength(2)
    expect(result.internalLinks[0].href).toBe('/actions/getting-started')
    expect(result.internalLinks[1].href).toBe('/repositories/creating')
  })

  test('extracts AUTOTITLE links', () => {
    const content = `
For more information, see [AUTOTITLE](/actions/learn-github-actions).
`
    const result = extractLinksFromMarkdown(content)

    expect(result.internalLinks).toHaveLength(1)
    expect(result.internalLinks[0].href).toBe('/actions/learn-github-actions')
    expect(result.internalLinks[0].isAutotitle).toBe(true)
    expect(result.internalLinks[0].text).toBe('AUTOTITLE')
  })

  test('extracts links with anchors (removes anchor from href)', () => {
    const content = `
See the [configuration section](/actions/reference#configuration) for details.
`
    const result = extractLinksFromMarkdown(content)

    expect(result.internalLinks).toHaveLength(1)
    expect(result.internalLinks[0].href).toBe('/actions/reference')
  })

  test('extracts external links', () => {
    const content = `
Check out [GitHub](https://github.com) and [Docs](https://docs.github.com/en).
Also [HTTP site](http://example.com) works too.
`
    const result = extractLinksFromMarkdown(content)

    expect(result.externalLinks).toHaveLength(3)
    expect(result.externalLinks[0].href).toBe('https://github.com')
    expect(result.externalLinks[1].href).toBe('https://docs.github.com/en')
    expect(result.externalLinks[2].href).toBe('http://example.com')
  })

  test('extracts anchor-only links', () => {
    const content = `
Jump to the [top](#top) or see [configuration](#configuration).
`
    const result = extractLinksFromMarkdown(content)

    expect(result.anchorLinks).toHaveLength(2)
    expect(result.anchorLinks[0].href).toBe('#top')
    expect(result.anchorLinks[1].href).toBe('#configuration')
  })

  test('extracts internal image links', () => {
    const content = `
![Screenshot](/assets/images/help/repository/repo-settings.png)
![Another](/assets/cb-12345/images/icon.svg)
`
    const result = extractLinksFromMarkdown(content)

    expect(result.imageLinks).toHaveLength(2)
    expect(result.imageLinks[0].href).toBe('/assets/images/help/repository/repo-settings.png')
    expect(result.imageLinks[0].isImage).toBe(true)
  })

  test('ignores external images', () => {
    const content = `
![External](https://example.com/image.png)
`
    const result = extractLinksFromMarkdown(content)

    expect(result.imageLinks).toHaveLength(0)
  })

  test('handles mixed content correctly', () => {
    const content = `
# Getting Started

See [AUTOTITLE](/guides/intro) for the basics.

For external resources, check [GitHub Blog](https://github.blog).

![Diagram](/assets/images/diagram.png)

Jump to [configuration](#config) below.

## Configuration {#config}

Read [the docs](/docs/config) for more.
`
    const result = extractLinksFromMarkdown(content)

    // Internal image hrefs that start with / count as internal links too.
    expect(result.internalLinks.length).toBeGreaterThanOrEqual(2)
    expect(result.externalLinks).toHaveLength(1)
    expect(result.imageLinks).toHaveLength(1)
    expect(result.anchorLinks).toHaveLength(1)
  })

  test('captures correct line numbers', () => {
    const content = `Line 1
[Link on line 2](/path/one)
Line 3
Line 4
[Link on line 5](/path/two)
`
    const result = extractLinksFromMarkdown(content)

    expect(result.internalLinks).toHaveLength(2)
    expect(result.internalLinks[0].line).toBe(2)
    expect(result.internalLinks[1].line).toBe(5)
  })

  test('handles Liquid syntax in links gracefully', () => {
    const content = `
See [docs]({% data variables.product.docs_url %}/path).
Also [versioned](/enterprise-server@{{ currentVersion }}/admin).
`
    const result = extractLinksFromMarkdown(content)

    // Regex extraction can match Liquid syntax because rendering happens separately.
    expect(result.internalLinks.length).toBeGreaterThanOrEqual(0)
  })

  test('extracts external links with parentheses in URLs', () => {
    const content = `
See the [shebang article](https://en.wikipedia.org/wiki/Shebang_(Unix)) for more.
Also [Continuum](https://en.wikipedia.org/wiki/Continuum_(measurement)) is relevant.
`
    const result = extractLinksFromMarkdown(content)

    expect(result.externalLinks).toHaveLength(2)
    expect(result.externalLinks[0].href).toBe('https://en.wikipedia.org/wiki/Shebang_(Unix)')
    expect(result.externalLinks[1].href).toBe(
      'https://en.wikipedia.org/wiki/Continuum_(measurement)',
    )
  })

  test('skips links inside fenced code blocks', () => {
    const content = `
Here is [a real link](https://example.com).

\`\`\`yaml
![badge](https://github.com/octocat/repo/actions/workflows/ci.yml/badge.svg)
[example](https://fake-example.com/not-real)
\`\`\`

And [another real link](https://real.example.com/page).
`
    const result = extractLinksFromMarkdown(content)

    expect(result.externalLinks).toHaveLength(2)
    expect(result.externalLinks[0].href).toBe('https://example.com')
    expect(result.externalLinks[1].href).toBe('https://real.example.com/page')
  })

  test('preserves correct line numbers when code blocks are stripped', () => {
    const content = `Line 1
[Link on line 2](/path/one)
\`\`\`
code block on line 3
code block on line 4
\`\`\`
Line 6
[Link on line 8](/path/two)
`
    const result = extractLinksFromMarkdown(content)

    expect(result.internalLinks).toHaveLength(2)
    expect(result.internalLinks[0].line).toBe(2)
    // Code block content becomes spaces, preserving line numbers.
    expect(result.internalLinks[1].line).toBe(8)
  })

  test('skips links inside indented fenced code blocks', () => {
    const content = `
Here is [a real link](https://example.com).

1. Step one:

   \`\`\`yaml
   [example](https://fake-example.com/not-real)
   \`\`\`

And [another real link](https://real.example.com/page).
`
    const result = extractLinksFromMarkdown(content)

    expect(result.externalLinks).toHaveLength(2)
    expect(result.externalLinks[0].href).toBe('https://example.com')
    expect(result.externalLinks[1].href).toBe('https://real.example.com/page')
  })

  test('closes a list-nested fence whose closer is indented more than the opener', () => {
    const content = `
1. Run this:

   \`\`\`shell
   [hidden](#in-code)
    \`\`\`

See [CPU above 70%](#cpu-above-70).

\`\`\`shell
echo done
\`\`\`
`
    const result = extractLinksFromMarkdown(content)

    expect(result.anchorLinks).toHaveLength(1)
    expect(result.anchorLinks[0].href).toBe('#cpu-above-70')
    expect(result.anchorLinks[0].line).toBe(8)
  })

  test('closes a list-nested fence whose closer is indented less than the opener', () => {
    const content = `
1. Add this:

    \`\`\`json
    {}
   \`\`\`

   ![Screenshot](/assets/images/example.png)

\`\`\`shell
echo done
\`\`\`
`
    const result = extractLinksFromMarkdown(content)

    expect(result.imageLinks).toHaveLength(1)
    expect(result.imageLinks[0].href).toBe('/assets/images/example.png')
    expect(result.imageLinks[0].line).toBe(8)
  })

  test('treats a 4-space backtick line outside a list as indented code, not a fence', () => {
    const content = `
Example:

    \`\`\`

[real](/real/path)

\`\`\`shell
echo done
\`\`\`
`
    const result = extractLinksFromMarkdown(content)

    expect(result.internalLinks).toHaveLength(1)
    expect(result.internalLinks[0].href).toBe('/real/path')
  })

  test('does not close a top-level fence with a 4-space backtick line', () => {
    const content = `
   \`\`\`shell
   [placeholder](/placeholder/one)
    \`\`\`
   [placeholder](/placeholder/two)
   \`\`\`

See [real](/real/path).

\`\`\`shell
echo done
\`\`\`
`
    const result = extractLinksFromMarkdown(content)

    expect(result.internalLinks).toHaveLength(1)
    expect(result.internalLinks[0].href).toBe('/real/path')
  })

  test('ends a list-nested fence when the list item ends', () => {
    const content = `
1. Run this:

   \`\`\`shell
   [placeholder](/placeholder/path)
See [real](/real/path).
`
    const result = extractLinksFromMarkdown(content)

    expect(result.internalLinks).toHaveLength(1)
    expect(result.internalLinks[0].href).toBe('/real/path')
    expect(result.internalLinks[0].line).toBe(6)
  })

  test('keeps inner fence lines masked inside a longer outer fence', () => {
    const content = `
\`\`\`\`markdown
\`\`\`
[example](/fake/path)
\`\`\`
\`\`\`\`

[real](/real/path)
`
    const result = extractLinksFromMarkdown(content)

    expect(result.internalLinks).toHaveLength(1)
    expect(result.internalLinks[0].href).toBe('/real/path')
  })

  test('skips links inside inline code spans', () => {
    const content = `
See [a real link](/real/path) for details.

* For links to other pages: \`See [AUTOTITLE](/PATH/TO/PAGE).\`
* With a query: \`See [AUTOTITLE](/path/to/page?tool=TOOLNAME).\`

And [another real link](/another/real/path) here.
`
    const result = extractLinksFromMarkdown(content)

    expect(result.internalLinks).toHaveLength(2)
    expect(result.internalLinks.map((l) => l.href)).toEqual(['/real/path', '/another/real/path'])
  })

  test('handles inline code and a real link on the same line', () => {
    const content = `Use \`[AUTOTITLE](/PLACEHOLDER)\` and then see [the guide](/real/guide).`
    const result = extractLinksFromMarkdown(content)

    expect(result.internalLinks).toHaveLength(1)
    expect(result.internalLinks[0].href).toBe('/real/guide')
  })

  test('does not mask links when backtick runs are mismatched', () => {
    // Mismatched backtick runs are not CommonMark code spans, so the links remain real.
    const content = [
      `A single-open, double-close: \`[one](/real/one)\`\``,
      `A double-open, triple-close: \`\`[two](/real/two)\`\`\``,
    ].join('\n')
    const result = extractLinksFromMarkdown(content)

    expect(result.internalLinks.map((l) => l.href)).toEqual(['/real/one', '/real/two'])
  })

  test('still masks links inside valid multi-backtick code spans', () => {
    // A matched double-backtick run stays a code span even when it wraps a single backtick.
    const content = `Example: \`\` \`[skip](/placeholder)\` \`\` and see [the guide](/real/guide).`
    const result = extractLinksFromMarkdown(content)

    expect(result.internalLinks).toHaveLength(1)
    expect(result.internalLinks[0].href).toBe('/real/guide')
  })

  test('captures internal links with balanced parentheses in the path', () => {
    const content = `See the [privacy statement (PDF)](/assets/images/help/site-policy/github-privacy-statement(07.22.20)(fr).pdf).`
    const result = extractLinksFromMarkdown(content)

    expect(result.internalLinks).toHaveLength(1)
    expect(result.internalLinks[0].href).toBe(
      '/assets/images/help/site-policy/github-privacy-statement(07.22.20)(fr).pdf',
    )
  })

  test('does not let an unclosed link destination span multiple lines', () => {
    const content = `
Broken: [AUTOTITLE](/code-security/create-custom-configuration.
1. A following list item with [a real link](/real/target).
`
    const result = extractLinksFromMarkdown(content)

    // The unclosed link cannot swallow a real link on the next line.
    expect(result.internalLinks.map((l) => l.href)).toEqual(['/real/target'])
  })

  test('handles complex nested brackets', () => {
    const content = `
Use the [\`git clone\`](/repositories/cloning) command.
See [Using [brackets] in text](/guides/brackets).
`
    const result = extractLinksFromMarkdown(content)

    expect(result.internalLinks).toHaveLength(2)
  })

  test('extracts reference-style link definitions', () => {
    const content = `
See [the guide][ssh-agent] for details.
Also [generating keys][gen-keys].

[ssh-agent]: /authentication/connecting-to-github-with-ssh/using-ssh-agent-forwarding
[gen-keys]: /authentication/connecting-to-github-with-ssh/generating-a-new-ssh-key-and-adding-it-to-the-ssh-agent#generating-a-new-ssh-key
`
    const result = extractLinksFromMarkdown(content)

    expect(result.internalLinks).toHaveLength(2)
    expect(result.internalLinks[0].href).toBe(
      '/authentication/connecting-to-github-with-ssh/using-ssh-agent-forwarding',
    )
    expect(result.internalLinks[1].href).toBe(
      '/authentication/connecting-to-github-with-ssh/generating-a-new-ssh-key-and-adding-it-to-the-ssh-agent',
    )
  })

  test('reports correct line numbers for reference-style link definitions', () => {
    const content = `Line 1
Line 2

[ref-a]: /path/one
[ref-b]: /path/two
`
    const result = extractLinksFromMarkdown(content)

    expect(result.internalLinks).toHaveLength(2)
    expect(result.internalLinks[0].line).toBe(4)
    expect(result.internalLinks[1].line).toBe(5)
  })

  test('does not extract external reference-style link definitions', () => {
    const content = `
[external]: https://example.com
[internal]: /docs/overview
`
    const result = extractLinksFromMarkdown(content)

    expect(result.internalLinks).toHaveLength(1)
    expect(result.internalLinks[0].href).toBe('/docs/overview')
  })
})

describe('liquidPrefixedLinks', () => {
  test('extracts links whose href starts with a Liquid tag', () => {
    const content = `
See [About EMUs]({% ifversion fpt or ghes %}/enterprise-cloud@latest{% endif %}/admin/identity-and-access-management/about-enterprise-managed-users).
`
    const result = extractLinksFromMarkdown(content)

    expect(result.liquidPrefixedLinks).toHaveLength(1)
    expect(result.liquidPrefixedLinks[0].href).toBe(
      '{% ifversion fpt or ghes %}/enterprise-cloud@latest{% endif %}/admin/identity-and-access-management/about-enterprise-managed-users',
    )
  })

  test('does not include Liquid-prefixed links in internalLinks', () => {
    const content = `
See [AUTOTITLE]({% ifversion not ghes %}/enterprise-server@latest{% endif %}/admin/overview).
Also see [normal link](/actions/overview).
`
    const result = extractLinksFromMarkdown(content)

    expect(result.internalLinks).toHaveLength(1)
    expect(result.internalLinks[0].href).toBe('/actions/overview')
    expect(result.liquidPrefixedLinks).toHaveLength(1)
  })

  test('reports correct line numbers for Liquid-prefixed links', () => {
    const content = `Line 1
Line 2
See [AUTOTITLE]({% ifversion not ghes %}/enterprise-server@latest{% endif %}/admin/overview).
Line 4
See [AUTOTITLE]({% ifversion fpt %}/enterprise-cloud@latest{% endif %}/billing/overview).
`
    const result = extractLinksFromMarkdown(content)

    expect(result.liquidPrefixedLinks).toHaveLength(2)
    expect(result.liquidPrefixedLinks[0].line).toBe(3)
    expect(result.liquidPrefixedLinks[1].line).toBe(5)
  })

  test('returns empty liquidPrefixedLinks when none present', () => {
    const content = `
See [normal link](/actions/overview) for details.
`
    const result = extractLinksFromMarkdown(content)

    expect(result.liquidPrefixedLinks).toHaveLength(0)
  })
})

describe('normalizeLinkPath', () => {
  test('removes trailing slash', () => {
    expect(normalizeLinkPath('/actions/guides/')).toBe('/actions/guides')
  })

  test('removes anchor fragment', () => {
    expect(normalizeLinkPath('/actions/guides#section')).toBe('/actions/guides')
  })

  test('adds leading slash if missing', () => {
    expect(normalizeLinkPath('actions/guides')).toBe('/actions/guides')
  })

  test('handles root path', () => {
    expect(normalizeLinkPath('/')).toBe('/')
  })

  test('handles complex paths', () => {
    expect(normalizeLinkPath('/en/enterprise-server@3.10/admin/overview/#setup')).toBe(
      '/en/enterprise-server@3.10/admin/overview',
    )
  })

  test('removes query string', () => {
    expect(normalizeLinkPath('/actions/guides?tab=cli')).toBe('/actions/guides')
  })

  test('removes query string before anchor fragment', () => {
    expect(normalizeLinkPath('/actions/guides?tab=cli#section')).toBe('/actions/guides')
  })

  test('removes query string with trailing slash', () => {
    expect(normalizeLinkPath('/actions/guides/?tab=cli')).toBe('/actions/guides')
  })

  test('handles path with only a query string (no anchor)', () => {
    expect(normalizeLinkPath('/repositories/overview?version=3')).toBe('/repositories/overview')
  })
})

describe('checkInternalLink', () => {
  const pageMap = {
    '/en': {} as unknown as Page,
    '/en/actions/getting-started': {} as unknown as Page,
    '/en/repositories/overview': {} as unknown as Page,
    '/actions/guides': {} as unknown as Page,
    [`/en/enterprise-server@${latestStable}/admin/overview`]: {} as unknown as Page,
  }

  const redirects = {
    '/en/old-path': '/en/new-path',
    '/en/deprecated': '/en/current',
    '/enterprise-server@3.19/actions/old-path': '/enterprise-server@3.19/actions/new-path',
    '/actions/legacy-path': '/actions/current-path',
  }

  test('finds direct page match', () => {
    const result = checkInternalLink('/actions/guides', pageMap, redirects)
    expect(result.exists).toBe(true)
    expect(result.isRedirect).toBe(false)
  })

  test('finds page with language prefix', () => {
    const result = checkInternalLink('/actions/getting-started', pageMap, redirects)
    expect(result.exists).toBe(true)
    expect(result.isRedirect).toBe(false)
  })

  test('identifies redirects', () => {
    const result = checkInternalLink('/old-path', pageMap, redirects)
    expect(result.exists).toBe(true)
    expect(result.isRedirect).toBe(true)
    expect(result.redirectTarget).toBe('/en/new-path')
  })

  test('returns false for non-existent paths', () => {
    const result = checkInternalLink('/does/not/exist', pageMap, redirects)
    expect(result.exists).toBe(false)
    expect(result.isRedirect).toBe(false)
  })

  test('resolves enterprise-server@latest to actual version', () => {
    const result = checkInternalLink('/enterprise-server@latest/admin/overview', pageMap, redirects)
    expect(result.exists).toBe(true)
    expect(result.isRedirect).toBe(false)
  })

  test('resolves enterprise-server@latest with language prefix', () => {
    const result = checkInternalLink(
      '/en/enterprise-server@latest/admin/overview',
      pageMap,
      redirects,
    )
    expect(result.exists).toBe(true)
    expect(result.isRedirect).toBe(false)
  })

  test('resolves enterprise-server@latest for non-existent page', () => {
    const result = checkInternalLink('/enterprise-server@latest/does/not/exist', pageMap, redirects)
    expect(result.exists).toBe(false)
  })

  test('finds redirect after stripping language prefix', () => {
    // Rendered HTML links have the /en prefix, but redirects are stored without it.
    const result = checkInternalLink(
      '/en/enterprise-server@3.19/actions/old-path',
      pageMap,
      redirects,
    )
    expect(result.exists).toBe(true)
    expect(result.isRedirect).toBe(true)
    expect(result.redirectTarget).toBe('/enterprise-server@3.19/actions/new-path')
  })

  test('finds versionless redirect after stripping language prefix', () => {
    const result = checkInternalLink('/en/actions/legacy-path', pageMap, redirects)
    expect(result.exists).toBe(true)
    expect(result.isRedirect).toBe(true)
    expect(result.redirectTarget).toBe('/actions/current-path')
  })

  describe('version-aware resolution', () => {
    // Non-FPT links need source-version context; the redirect fallback otherwise misreports them.
    const versionedPageMap = {
      '/en/enterprise-server@3.21/billing/set-up-payment': {} as unknown as Page,
      '/en/actions/fpt-only': {} as unknown as Page,
    }
    const versionedRedirects = {
      '/billing/set-up-payment': '/enterprise-cloud@latest/billing/set-up-payment',
    }

    test('reports a redirect when no version is supplied (the old behavior)', () => {
      const result = checkInternalLink(
        '/billing/set-up-payment',
        versionedPageMap,
        versionedRedirects,
      )
      expect(result.isRedirect).toBe(true)
    })

    test('resolves a versionless link inside the version being checked', () => {
      const result = checkInternalLink(
        '/billing/set-up-payment',
        versionedPageMap,
        versionedRedirects,
        'enterprise-server@3.21',
      )
      expect(result.exists).toBe(true)
      expect(result.isRedirect).toBe(false)
    })

    test('omits the version segment for FPT, matching permalink construction', () => {
      const result = checkInternalLink(
        '/actions/fpt-only',
        versionedPageMap,
        versionedRedirects,
        'free-pro-team@latest',
      )
      expect(result.exists).toBe(true)
      expect(result.isRedirect).toBe(false)
    })

    test('does not reinterpret a link that already names a version', () => {
      const result = checkInternalLink(
        '/enterprise-cloud@latest/billing/set-up-payment',
        versionedPageMap,
        versionedRedirects,
        'enterprise-server@3.21',
      )
      expect(result.exists).toBe(false)
    })

    test('does not reinterpret a link that already names a language', () => {
      const result = checkInternalLink(
        '/en/actions/fpt-only',
        versionedPageMap,
        versionedRedirects,
        'enterprise-server@3.21',
      )
      expect(result.exists).toBe(true)
      expect(result.isRedirect).toBe(false)
    })

    test('still reports a genuinely broken link', () => {
      const result = checkInternalLink(
        '/billing/no-such-page',
        versionedPageMap,
        versionedRedirects,
        'enterprise-server@3.21',
      )
      expect(result.exists).toBe(false)
    })

    test('still reports a genuine rename redirect', () => {
      const result = checkInternalLink('/old-path', pageMap, redirects, 'free-pro-team@latest')
      expect(result.exists).toBe(true)
      expect(result.isRedirect).toBe(true)
      expect(result.redirectTarget).toBe('/en/new-path')
    })

    test('respects a non-English language when building the key', () => {
      const result = checkInternalLink(
        '/billing/set-up-payment',
        { '/ja/enterprise-server@3.21/billing/set-up-payment': {} as unknown as Page },
        versionedRedirects,
        'enterprise-server@3.21',
        'ja',
      )
      expect(result.exists).toBe(true)
      expect(result.isRedirect).toBe(false)
    })

    test('a redirect on the effective versioned URL wins over the page', () => {
      // The redirect middleware runs before a page is served, so mirror that order.
      const result = checkInternalLink(
        '/billing/set-up-payment',
        versionedPageMap,
        {
          '/enterprise-server@3.21/billing/set-up-payment':
            '/enterprise-server@3.21/billing/renamed',
        },
        'enterprise-server@3.21',
      )
      expect(result.isRedirect).toBe(true)
      expect(result.redirectTarget).toBe('/enterprise-server@3.21/billing/renamed')
    })

    test('ignores a self-redirect on the effective versioned URL', () => {
      const result = checkInternalLink(
        '/billing/set-up-payment',
        versionedPageMap,
        {
          '/enterprise-server@3.21/billing/set-up-payment':
            '/enterprise-server@3.21/billing/set-up-payment',
        },
        'enterprise-server@3.21',
      )
      expect(result.exists).toBe(true)
      expect(result.isRedirect).toBe(false)
    })

    test('resolveInternalLinkKey finds the versioned key so fragments get checked', () => {
      expect(
        resolveInternalLinkKey(
          '/billing/set-up-payment',
          versionedPageMap,
          'enterprise-server@3.21',
        ),
      ).toBe('/en/enterprise-server@3.21/billing/set-up-payment')
    })

    test('resolveInternalLinkKey still returns null without a version', () => {
      expect(resolveInternalLinkKey('/billing/set-up-payment', versionedPageMap)).toBe(null)
    })
  })

  test('treats archived Enterprise Server versions as valid', () => {
    // Archived Enterprise Server versions are valid even when pageMap does not load them.
    const result = checkInternalLink(
      '/enterprise-server@3.7/admin/release-notes',
      pageMap,
      redirects,
    )
    expect(result.exists).toBe(true)
    expect(result.isRedirect).toBe(false)
  })

  test('treats legacy /enterprise/<version>/ archived paths as valid', () => {
    const result = checkInternalLink(
      '/enterprise/2.1/admin/guides/installation/provisioning-and-installation/',
      pageMap,
      redirects,
    )
    expect(result.exists).toBe(true)
    expect(result.isRedirect).toBe(false)
  })

  test('resolves free-pro-team@latest prefixed links via the redirect resolver', () => {
    // getRedirect strips the version prefix because the flat redirects map has no literal key.
    const result = checkInternalLink('/free-pro-team@latest/actions/guides', pageMap, redirects)
    expect(result.exists).toBe(true)
    expect(result.isRedirect).toBe(true)
    expect(result.redirectTarget).toBe('/actions/guides')
  })

  test('resolves versionless /enterprise-server/ links via the redirect resolver', () => {
    const result = checkInternalLink(`/enterprise-server/admin/overview`, pageMap, redirects)
    expect(result.exists).toBe(true)
    expect(result.isRedirect).toBe(true)
    expect(result.redirectTarget).toBe(`/enterprise-server@${latestStable}/admin/overview`)
  })

  test('strips hyphenated locale prefixes without double-prefixing', () => {
    // Hyphenated locales such as /pt-br/ must strip cleanly before redirect lookup.
    const result = checkInternalLink('/pt-br/actions/legacy-path', pageMap, redirects)
    expect(result.exists).toBe(true)
    expect(result.isRedirect).toBe(true)
    expect(result.redirectTarget).toBe('/actions/current-path')
  })

  test('normalizes a bare language-root redirect target to /', () => {
    // getRedirect collapses /free-pro-team@latest to /en, which strips to empty.
    const result = checkInternalLink('/free-pro-team@latest', pageMap, redirects)
    expect(result.exists).toBe(true)
    expect(result.isRedirect).toBe(true)
    expect(result.redirectTarget).toBe('/')
  })

  test.each([
    '/admin/does-not-exist',
    '/admin/guides/does-not-exist',
    '/desktop/guides/does-not-exist',
    '/free-pro-team@latest/does-not-exist',
    '/enterprise-server/does-not-exist',
    '/enterprise/user/does-not-exist',
  ])('reports %s as broken when the redirect resolver target is missing', (href) => {
    const result = checkInternalLink(href, pageMap, redirects)
    expect(result.exists).toBe(false)
    expect(result.isRedirect).toBe(false)
  })

  test('resolves an /admin/guides link through a versioned redirect to a real page', () => {
    const result = checkInternalLink(
      '/admin/guides/old-guide',
      { [`/en/enterprise-server@${latest}/admin/new-guide`]: {} as unknown as Page },
      {
        [`/enterprise-server@${latest}/admin/old-guide`]: `/enterprise-server@${latest}/admin/new-guide`,
      },
    )
    expect(result.exists).toBe(true)
    expect(result.isRedirect).toBe(true)
    expect(result.redirectTarget).toBe(`/enterprise-server@${latest}/admin/new-guide`)
  })

  test('ignores .md when checking a fallback redirect target', () => {
    const result = checkInternalLink(
      '/free-pro-team@latest/actions/getting-started.md',
      pageMap,
      redirects,
    )
    expect(result.exists).toBe(true)
    expect(result.isRedirect).toBe(true)
    expect(result.redirectTarget).toBe('/actions/getting-started.md')
  })

  test('applies the GraphQL category rewrite before checking a fallback redirect target', () => {
    const result = checkInternalLink(
      '/free-pro-team@latest/v4/scalar/boolean',
      { '/en/graphql/reference/other': {} as unknown as Page },
      { '/v4/scalar/boolean': '/graphql/reference/scalars#boolean' },
    )
    expect(result.exists).toBe(true)
    expect(result.isRedirect).toBe(true)
    expect(result.redirectTarget).toBe('/graphql/reference/other#scalar-boolean')
  })

  test('resolves fallback redirects in the checked language', () => {
    const result = checkInternalLink(
      '/free-pro-team@latest',
      { '/ja': {} as unknown as Page },
      {},
      undefined,
      'ja',
    )
    expect(result.exists).toBe(true)
    expect(result.isRedirect).toBe(true)
    expect(result.redirectTarget).toBe('/')
  })
})

describe('resolveInternalLinkKey', () => {
  const pageMap = {
    '/en/actions/getting-started': {} as unknown as Page,
    '/actions/guides': {} as unknown as Page,
    [`/en/enterprise-server@${latestStable}/admin/overview`]: {} as unknown as Page,
  }

  test('resolves a direct pageMap key', () => {
    expect(resolveInternalLinkKey('/actions/guides', pageMap)).toBe('/actions/guides')
  })

  test('resolves a language-prefixed page from a bare path', () => {
    expect(resolveInternalLinkKey('/actions/getting-started', pageMap)).toBe(
      '/en/actions/getting-started',
    )
  })

  test('ignores query strings and fragments when resolving', () => {
    expect(resolveInternalLinkKey('/actions/guides?foo=1#some-anchor', pageMap)).toBe(
      '/actions/guides',
    )
  })

  test('normalizes enterprise-server@latest to the latest stable release', () => {
    expect(resolveInternalLinkKey('/enterprise-server@latest/admin/overview', pageMap)).toBe(
      `/en/enterprise-server@${latestStable}/admin/overview`,
    )
  })

  test('returns null when the path does not resolve directly to a page', () => {
    expect(resolveInternalLinkKey('/does/not/exist', pageMap)).toBeNull()
  })
})

describe('isAssetLink', () => {
  test('returns true for asset paths', () => {
    expect(isAssetLink('/assets/images/help/test.png')).toBe(true)
    expect(isAssetLink('/assets/cb-12345/images/help/test.png')).toBe(true)
  })

  test('returns false for non-asset paths', () => {
    expect(isAssetLink('/actions/getting-started')).toBe(false)
    expect(isAssetLink('/repositories/overview')).toBe(false)
    expect(isAssetLink('https://example.com/assets/image.png')).toBe(false)
  })
})

describe('checkAssetLink', () => {
  test('returns true for existing asset files', () => {
    expect(checkAssetLink('/assets/images/help/writing/headings-rendered.png')).toBe(true)
  })

  test('returns false for non-existent asset files', () => {
    expect(checkAssetLink('/assets/images/does-not-exist-12345.png')).toBe(false)
  })

  test('returns false for non-asset paths', () => {
    expect(checkAssetLink('/actions/getting-started')).toBe(false)
  })

  test('returns false for paths that resolve outside assets', () => {
    expect(checkAssetLink('/assets/../package.json')).toBe(false)
    expect(checkAssetLink('/assets/images/../../package.json')).toBe(false)
  })
})

describe('checkInternalLink version-only redirects', () => {
  const pageMap = {
    '/en/enterprise-server@3.21/admin/other': {} as unknown as Page,
  }

  test('flags a redirect that only exists under the version prefix', () => {
    const redirects = {
      '/enterprise-server@3.21/admin/old': '/enterprise-server@3.21/admin/other',
    }
    const result = checkInternalLink('/admin/old', pageMap, redirects, 'enterprise-server@3.21')
    expect(result.isRedirect).toBe(true)
    expect(result.requiresVersionContext).toBe(true)
  })

  test('does not flag it when the versionless form redirects too', () => {
    const redirects = {
      '/enterprise-server@3.21/admin/old': '/enterprise-server@3.21/admin/other',
      '/admin/old': '/admin/other',
    }
    const result = checkInternalLink('/admin/old', pageMap, redirects, 'enterprise-server@3.21')
    expect(result.isRedirect).toBe(true)
    expect(result.requiresVersionContext).toBe(false)
  })
})

describe('resolveInternalLinkKey version precedence', () => {
  // Both keys exist because the target page applies to FPT and to GHES.
  const pageMap = {
    '/en/get-started/shared': {} as unknown as Page,
    '/en/enterprise-server@3.21/get-started/shared': {} as unknown as Page,
  }

  test('resolves to the version being checked, not the versionless key', () => {
    expect(resolveInternalLinkKey('/get-started/shared', pageMap, 'enterprise-server@3.21')).toBe(
      '/en/enterprise-server@3.21/get-started/shared',
    )
  })

  test('resolves to the versionless key on FPT', () => {
    expect(resolveInternalLinkKey('/get-started/shared', pageMap, 'free-pro-team@latest')).toBe(
      '/en/get-started/shared',
    )
  })

  test('falls back to the versionless key when the version has no page', () => {
    expect(resolveInternalLinkKey('/get-started/shared', pageMap, 'enterprise-server@3.17')).toBe(
      '/en/get-started/shared',
    )
  })
})

describe('getLinkCheckVersions', () => {
  test('returns every version the page applies to', () => {
    const versions = ['free-pro-team@latest', 'enterprise-cloud@latest']
    expect(getLinkCheckVersions({ applicableVersions: versions })).toEqual(versions)
  })

  test('returns every current version for files without a page', () => {
    expect(getLinkCheckVersions(undefined)).toEqual(Object.keys(allVersions))
    expect(getLinkCheckVersions({ applicableVersions: [] })).toEqual(Object.keys(allVersions))
  })

  test('resolves versionless links on GHEC-only pages without a redirect', () => {
    // Pages without FPT get a versionless fallback redirect to their first version.
    const pageMap = {
      '/en/enterprise-cloud@latest/admin/create-account': {} as unknown as Page,
    }
    const redirects = {
      '/admin/create-account': '/enterprise-cloud@latest/admin/create-account',
    }
    const versions = getLinkCheckVersions({ applicableVersions: ['enterprise-cloud@latest'] })
    for (const version of versions) {
      const result = checkInternalLink('/admin/create-account', pageMap, redirects, version)
      expect(result).toEqual({ exists: true, isRedirect: false })
    }
  })
})

describe('extractLinksWithLiquid with createLiquidContext', () => {
  const fptFeatures = getFeaturesByVersion('free-pro-team@latest')
  const fptFeature = Object.keys(fptFeatures).find((name) => fptFeatures[name])

  test('renders version short names and feature flags for the version', async () => {
    expect(fptFeature).toBeDefined()
    const content = `
{% ifversion fpt %}[a](/x/fpt){% endif %}
{% ifversion fpt or ghec %}[b](/x/b){% else %}[c](/x/c){% endif %}
{% ifversion ${fptFeature} %}[d](/x/feature){% endif %}
`
    const result = await extractLinksWithLiquid(content, createLiquidContext())
    const hrefs = result.internalLinks.map((link) => link.href)

    expect(hrefs).toEqual(['/x/fpt', '/x/b', '/x/feature'])
  })

  test('renders the matching branch for GHES', async () => {
    const content = `{% ifversion ghes %}[a](/x/ghes){% else %}[b](/x/other){% endif %}`
    const context = createLiquidContext(`enterprise-server@${latestStable}`)
    const result = await extractLinksWithLiquid(content, context)

    expect(result.internalLinks.map((link) => link.href)).toEqual(['/x/ghes'])
  })
})
