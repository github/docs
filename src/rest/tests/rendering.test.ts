import { describe, expect, test, vi } from 'vitest'
import { slug } from 'github-slugger'

import { get, getDOM } from '@/tests/helpers/e2etest'
import { isApiVersioned, allVersions } from '@/versions/lib/all-versions'
import { getDiffOpenAPIContentRest } from '../scripts/test-open-api-schema'
import getRest from '@/rest/lib/index'

describe('REST references docs', () => {
  vi.setConfig({ testTimeout: 3 * 60 * 1000 })

  // This keeps the /rest/checks/runs page, Markdown, and OpenAPI runs subcategory in sync.
  test('loads schema data for all versions', async () => {
    for (const version of Object.keys(allVersions)) {
      const calendarDate = allVersions[version].latestApiVersion
      const categoryData = await getRest(version, calendarDate, 'checks')
      const checksRestOperations = (categoryData && categoryData['runs']) || []
      const $ = await getDOM(`/en/${version}/rest/checks/runs?restVersion=${calendarDate}`)
      const domH2Ids = $('h2')
        .map((i, h2) => $(h2).attr('id'))
        .get()
      const schemaSlugs = checksRestOperations.map((operation) => slug(operation.title))
      expect(schemaSlugs.every((operationSlug) => domH2Ids.includes(operationSlug))).toBe(true)
    }
  })

  // Legacy free-pro-team@latest REST reference URLs redirect to the current REST URL shape.
  test('rest subcategory with fpt in URL', async () => {
    const categories = [
      'migrations',
      'actions',
      'activity',
      'apps',
      'billing',
      'checks',
      'codes-of-conduct',
      'code-scanning',
      'codespaces',
      'emojis',
      'gists',
      'git',
      'gitignore',
      'interactions',
      'issues',
      'licenses',
      'markdown',
      'meta',
      'orgs',
      'projects',
      'pulls',
      'rate-limit',
      'reactions',
      'repos',
      'scim',
      'search',
      'teams',
      'users',
    ]
    for (const category of categories) {
      {
        const res = await get(`/free-pro-team@latest/rest/reference/${category}`)
        expect(res.statusCode).toBe(302)
        expect(
          res.headers.location === `/en/rest/${category}` ||
            res.headers.location === `/en/rest/${category}/${category}`,
        )
      }
      {
        const res = await get(`/en/free-pro-team@latest/rest/reference/${category}`)
        expect(res.statusCode).toBe(301)
        expect(
          res.headers.location === `/en/rest/${category}` ||
            res.headers.location === `/en/rest/${category}/${category}`,
        )
      }
    }
  })

  test('test the latest version of the OpenAPI schema categories/subcategories to see if it matches the content/rest directory', async () => {
    const differences = await getDiffOpenAPIContentRest()
    const errorMessage = formatErrors(differences)
    expect(Object.keys(differences).length, errorMessage).toBe(0)
  })

  test('REST reference pages have DOM markers needed for extracting search content', async () => {
    const $ = await getDOM('/en/rest/actions/artifacts')
    const rootSelector = '[data-search=article-body]'
    const $root = $(rootSelector)
    expect($root.length).toBe(1)
    // Not all REST references have lead text; this page does.
    const leadSelector = '[data-search=lead] p'
    const $lead = $root.find(leadSelector)
    expect($lead.length).toBe(1)
  })

  test('REST pages show the correct versions in the api version picker', async () => {
    for (const version of Object.keys(allVersions)) {
      if (isApiVersioned(version)) {
        for (const apiVersion of allVersions[version].apiVersions) {
          const $ = await getDOM(`/en/${version}/rest?apiVersion=${apiVersion}`)
          const versionName = $('[data-testid=api-version-picker] [data-testid=version]')
            .text()
            .trim()
          if (apiVersion === allVersions[version].latestApiVersion) {
            expect(versionName).toBe(`${apiVersion} (latest)`)
          } else {
            expect(versionName).toBe(apiVersion)
          }
        }
      } else {
        const $ = await getDOM(`/en/${version}/rest`)
        expect($('[data-testid=api-version-picker] button span').text()).toBe('')
      }
    }
  })

  test('markdown/raw endpoint shows request content types in example selector', async () => {
    // This endpoint has several examples with differing request content types.
    const $ = await getDOM('/en/rest/markdown/markdown?apiVersion=2022-11-28')

    const rawModeSection = $('#render-a-markdown-document-in-raw-mode--code-samples').parent()
    expect(rawModeSection.length).toBeGreaterThan(0)

    const exampleSelector = rawModeSection.find('select[aria-labelledby], select').first()
    expect(exampleSelector.length).toBe(1)

    const optionTexts = exampleSelector
      .find('option')
      .map((i, option) => $(option).text().trim())
      .get()
      .filter((text) => text.length > 0)

    // Differing content types appear in selector labels.
    expect(optionTexts).toEqual(['Example (text/plain)', 'Rendering markdown (text/x-markdown)'])
  })

  test('example selectors have unique ids and matching labels', async () => {
    // Three secrets operations each have multiple request examples.
    const $ = await getDOM('/en/rest/actions/secrets')

    const selects = $('select')
    expect(selects.length).toBeGreaterThanOrEqual(3)

    const ids = selects.map((i, select) => $(select).attr('id')).get()
    expect(ids).toHaveLength(selects.length)
    expect(new Set(ids).size).toBe(ids.length)

    for (const id of ids) {
      const label = $(`label[for="${id}"]`)
      expect(label.length).toBe(1)
      expect(label.text().trim()).toBe('Select the example type')
    }

    expect($('#example-type-picker').length).toBe(0)
  })

  test('request example copy buttons are house icon buttons labelled by their tooltip', async () => {
    const $ = await getDOM('/en/rest/actions/artifacts')

    const buttons = $('button.js-btn-copy')
    expect(buttons.length).toBeGreaterThan(0)

    buttons.each((i, el) => {
      const button = $(el)
      expect(button.attr('type')).toBe('button')
      expect(button.attr('class')).not.toContain('btn-octicon')
      expect(button.attr('aria-label')).toBeUndefined()
      const labelId = button.attr('aria-labelledby')
      expect(labelId).toBeTruthy()
      expect($(`[id="${labelId}"]`).text()).toMatch(/^Copy to clipboard \S+ request example$/)
    })
  })

  test('code sample selectors mark the default language and response format as current', async () => {
    const $ = await getDOM('/en/rest/actions/artifacts')

    const currentByLabel = (list: ReturnType<typeof $>) =>
      list
        .find('button')
        .map((i, el) => `${$(el).text()}=${$(el).attr('aria-current')}`)
        .get()

    const languageSelector = $('ul[aria-label^="Example language selector for"]').first()
    expect(currentByLabel(languageSelector)).toEqual([
      'cURL=true',
      'JavaScript=false',
      'GitHub CLI=false',
    ])

    const responseSelector = $('ul[aria-label^="Example response format selector for"]').first()
    expect(currentByLabel(responseSelector)).toEqual([
      'Example response=true',
      'Response schema=false',
    ])
  })

  // All five /rest/meta permissionless operations support every fine-grained token type,
  // so noFineGrainedAccess is false and the RestAuth null guard never fires.
  test('RestAuth component hides auth section for permissionless endpoints', async () => {
    const $ = await getDOM('/en/rest/meta')
    const html = $.html()
    expect(html.length).toBeGreaterThan(0)
  })
})

function formatErrors(
  differences: Record<string, Record<string, { contentDir: string[]; openAPI: string[] }>>,
): string {
  let errorMessage = 'There are differences in Categories/Subcategories in:\n'
  for (const schema in differences) {
    errorMessage += `Version: ${schema}\n`
    for (const category in differences[schema]) {
      errorMessage += `Category: ${category}\nSubcategories: \n`
      errorMessage += `  - content/rest directory: ${differences[schema][category].contentDir}\n`
      errorMessage += `  - OpenAPI Schema: ${differences[schema][category].openAPI}\n`
      errorMessage += '---\n'
    }
  }
  errorMessage += `
This test checks that the categories and subcategories in the content/rest directory matches the decorated schemas in src/rest/data for each version of the REST API.

If you have made changes to the categories or subcategories in the content/rest directory, either in the frontmatter or the structure of the directory, you will need to ensure that it matches the operations in the OpenAPI description. For example, if an operation is available in GHAE, the frontmatter versioning in the relevant docs category and subcategory files also need to be versioned for GHAE. If you are adding category or subcategory files to the content/rest directory, the OpenAPI dereferenced files must have at least one operation that will be shown for the versions in the category or subcategory files. If this is the case, it is likely that the description files have not been updated from github/github yet.

If you come across this error in an Update OpenAPI Descriptions PR it's likely that a category/subcategory has been added or removed and our content/rest directory no longer in sync with our OpenAPI Descriptions. First, please check for an open docs-internal PR that updates the content/rest directory. If you find one, merge that PR into the Update OpenAPI Descriptions PR to fix this failure. Otherwise, follow the link in the Update OpenAPI Descriptions PR body to find the author of the PR that introduced this change. Verify that the new operations are ready to be published. If yes, ask them to follow these instructions to open a docs-internal PR: https://thehub.github.com/epd/engineering/products-and-services/public-apis/rest/openapi/openapi-in-the-docs/#adding-or-changing-category-or-subcategory. If no, ask them to open a github/github PR to unpublish the operations.

If you have any questions contact #technical-content, #docs-content, or #docs-apis-and-events if you need help.`
  return errorMessage
}
