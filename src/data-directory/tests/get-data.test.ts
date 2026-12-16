import fs from 'fs'
import path from 'path'

import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import languages from '@/languages/lib/languages-server'
import {
  getDataByLanguage,
  getDeepDataByLanguage,
  getUIDataMerged,
} from '@/data-directory/lib/get-data'
import { DataDirectory } from '@/tests/helpers/data-directory'

describe('get-data', () => {
  let dd: DataDirectory
  const enDirBefore = languages.en.dir
  // Only en is available in tests, so copy English metadata for Japanese fixtures.
  languages.ja = Object.assign({}, languages.en, {})

  beforeAll(() => {
    dd = new DataDirectory({
      data: {
        ui: {
          key: 'Value',
          deep: {
            er: 'Depth',
            est: 'Deepest',
          },
        },
        variables: {
          copilot: {
            prodname_copilot: 'GitHub Copilot',
          },
          product: {
            company_short: 'GitHub',
          },
          stuff: {
            foo: 'Foo',
            bar: 'Bar',
          },
        },
        reusables: {
          coolness: 'This is *Markdown*',
          otherness: '**Also** Markdown',
          ssh: {
            fingerprints: 'English fingerprints',
            known_hosts: 'English known hosts',
          },
        },
      },
    })
    languages.en.dir = dd.root

    const jaTranslationsRoot = path.join(dd.root, 'translations', 'ja-JP')
    fs.mkdirSync(jaTranslationsRoot, { recursive: true })
    languages.ja.dir = jaTranslationsRoot
    new DataDirectory(
      {
        data: {
          ui: {
            key: '価値',
            deep: {
              er: '深さ',
            },
          },
          variables: {
            copilot: {
              prodname_copilot: 'Translated Copilot',
            },
            product: {
              company_short: 'Translated GitHub',
            },
            stuff: {
              foo: 'フー',
            },
          },
          reusables: {
            coolness: 'これがマークダウンです',
            ssh: {
              fingerprints: 'Translated fingerprints',
              known_hosts: 'Translated known hosts',
            },
          },
        },
      },
      jaTranslationsRoot,
    )
  })

  afterAll(() => {
    dd.destroy()
    languages.en.dir = enDirBefore
  })

  test('getDataByLanguage variables English', () => {
    {
      const result = getDataByLanguage('variables.stuff.foo', 'en')
      expect(result).toBe('Foo')
    }
    {
      const result = getDataByLanguage('variables.stuff.bar', 'en')
      expect(result).toBe('Bar')
    }
    {
      const result = getDataByLanguage('variables.stuff.neverheardof', 'en')
      expect(result).toBeUndefined()
    }
  })

  test('getDataByLanguage variables with non-English', () => {
    {
      const result = getDataByLanguage('variables.stuff.foo', 'ja')
      expect(result).toBe('フー')
    }
    {
      const result = getDataByLanguage('variables.stuff.bar', 'ja')
      expect(result).toBe('Bar')
    }
    {
      const result = getDataByLanguage('variables.stuff.neverheardof', 'ja')
      expect(result).toBeUndefined()
    }
  })

  test('getDataByLanguage always reads selected variable data from English', () => {
    {
      const result = getDataByLanguage('variables.product.company_short', 'ja')
      expect(result).toBe('GitHub')
    }
    {
      const result = getDataByLanguage('variables.copilot.prodname_copilot', 'ja')
      expect(result).toBe('GitHub Copilot')
    }
  })

  test('getDataByLanguage variables failures', () => {
    {
      const result = getDataByLanguage('variables.stuff.key_non_existent', 'en')
      expect(result).toBeUndefined()
    }
    {
      const result = getDataByLanguage('variables.stuff.key_non_existent', 'ja')
      expect(result).toBeUndefined()
    }
    {
      const result = getDataByLanguage('variables.notpresent.whatever', 'en')
      expect(result).toBeUndefined()
    }
  })

  test('getDataByLanguage uses configured English root for always-English missing keys', () => {
    const result = getDataByLanguage('variables.product.prodname_dotcom', 'ja')
    expect(result).toBeUndefined()
  })

  test('getDataByLanguage reusables English', () => {
    {
      const result = getDataByLanguage('reusables.coolness', 'en')
      expect(result).toBe('This is *Markdown*')
    }
    {
      const result = getDataByLanguage('reusables.otherness', 'en')
      expect(result).toBe('**Also** Markdown')
    }
  })

  test('getDataByLanguage reusables non-English', () => {
    {
      const result = getDataByLanguage('reusables.coolness', 'ja')
      expect(result).toBe('これがマークダウンです')
    }
    {
      const result = getDataByLanguage('reusables.otherness', 'ja')
      expect(result).toBe('**Also** Markdown')
    }
  })

  test('getDataByLanguage always reads selected SSH reusables from English', () => {
    {
      const result = getDataByLanguage('reusables.ssh.fingerprints', 'ja')
      expect(result).toBe('English fingerprints')
    }
    {
      const result = getDataByLanguage('reusables.ssh.known_hosts', 'ja')
      expect(result).toBe('English known hosts')
    }
  })

  test('getDataByLanguage failures', () => {
    {
      const result = getDataByLanguage('reusables.neverheardof', 'en')
      expect(result).toBeUndefined()
    }
    {
      const result = getDataByLanguage('reusables.neverheardof', 'ja')
      expect(result).toBeUndefined()
    }
  })

  test('getUIDataMerged', () => {
    {
      const result = getUIDataMerged('en')
      expect(result.key).toBe('Value')
      expect((result.deep as Record<string, string>).er).toBe('Depth')
    }
    {
      const result = getUIDataMerged('ja')
      expect(result.key).toBe('価値')
      expect((result.deep as Record<string, string>).er).toBe('深さ')
      expect((result.deep as Record<string, string>).est).toBe('Deepest')
    }
  })

  test('getDeepDataByLanguage', () => {
    {
      const result = getDeepDataByLanguage('variables', 'en')
      expect((result.stuff as Record<string, string>).foo).toBe('Foo')
      expect((result.stuff as Record<string, string>).bar).toBe('Bar')
    }
    {
      const result = getDeepDataByLanguage('reusables', 'en')
      expect(result['coolness.md']).toBe('This is *Markdown*')
    }
  })

  test('getDeepDataByLanguage uses configured English root for always-English files', () => {
    const variables = getDeepDataByLanguage('variables', 'en')
    expect((variables.product as Record<string, string>).prodname_dotcom).toBeUndefined()
    expect((variables.copilot as Record<string, string>).prodname_copilot).toBe('GitHub Copilot')

    const sshReusables = getDeepDataByLanguage('reusables.ssh', 'en')
    expect(sshReusables['fingerprints.md']).toBe('English fingerprints')
    expect(sshReusables['known_hosts.md']).toBe('English known hosts')
  })
})

const VALID_ENGLISH_MARKDOWN = `
---
front: matter
---
*English* /Markdown/
`.trim()

const VALID_JAPANESE_MARKDOWN = `
---
front:matter
---
*Japanese* /Markdown/
`.trim()

const INVALID_JAPANESE_MARKDOWN = `
---
front: >'matter
---
*Japanese* /Markdown/
`.trim()

describe('get-data on corrupt translations', () => {
  let dd: DataDirectory
  const enDirBefore = languages.en.dir
  // Only en is available in tests, so copy English metadata for Japanese fixtures.
  languages.ja = Object.assign({}, languages.en, {})

  beforeAll(() => {
    dd = new DataDirectory({
      data: {
        ui: {
          key: 'Value',
        },
        variables: {
          everything: {
            is: 'Awesome',
          },
        },
        reusables: {
          cool: VALID_ENGLISH_MARKDOWN,
        },
      },
    })
    languages.en.dir = dd.root

    // getUIDataMerged caches by language code, so use codes no other test has read.
    const esTranslationsRoot = path.join(dd.root, 'translations', 'es-ES')
    fs.mkdirSync(path.join(esTranslationsRoot, 'data'), { recursive: true })
    fs.writeFileSync(
      path.join(esTranslationsRoot, 'data', 'ui.yml'),
      `>:This is not valid Yaml:>`,
      'utf-8',
    )
    languages.es = Object.assign({}, languages.en, { dir: esTranslationsRoot })
    const frTranslationsRoot = path.join(dd.root, 'translations', 'fr-FR')
    fs.mkdirSync(frTranslationsRoot, { recursive: true })
    languages.fr = Object.assign({}, languages.en, { dir: frTranslationsRoot })

    const jaTranslationsRoot = path.join(dd.root, 'translations', 'ja-JP')
    fs.mkdirSync(jaTranslationsRoot, { recursive: true })
    languages.ja.dir = jaTranslationsRoot
    new DataDirectory(
      {
        data: {
          variables: {
            everything: {
              is: 'just you wait',
            },
          },
          reusables: {
            cool: VALID_JAPANESE_MARKDOWN,
          },
        },
      },
      jaTranslationsRoot,
    )
    const ymlFile = path.join(jaTranslationsRoot, 'data', 'variables', 'everything.yml')
    console.assert(fs.existsSync(ymlFile), `${ymlFile} wasn't created`)
    fs.writeFileSync(ymlFile, `>:This is not valid Yaml:>`, 'utf-8')
    const mdFile = path.join(jaTranslationsRoot, 'data', 'reusables', 'cool.md')
    console.assert(fs.existsSync(mdFile), `${mdFile} wasn't created`)
    fs.writeFileSync(mdFile, INVALID_JAPANESE_MARKDOWN, 'utf-8')
  })

  afterAll(() => {
    dd.destroy()
    languages.en.dir = enDirBefore
    delete languages.es
    delete languages.fr
  })

  test('getDataByLanguage on a corrupt .yml file', () => {
    {
      const result = getDataByLanguage('variables.everything.is', 'en')
      expect(result).toBe('Awesome')
    }
    {
      const result = getDataByLanguage('variables.everything.is', 'ja')
      expect(result).toBe('Awesome')
    }
  })

  test('getDataByLanguage on a corrupt .md file', () => {
    {
      const result = getDataByLanguage('reusables.cool', 'en')
      expect(result).toBe('*English* /Markdown/')
    }
    {
      const result = getDataByLanguage('reusables.cool', 'ja')
      expect(result).toBe('*English* /Markdown/')
    }
  })

  test('getUIDataMerged on a corrupt ui.yml file', () => {
    const result = getUIDataMerged('es')
    expect(result.key).toBe('Value')
  })

  test('getUIDataMerged on a missing ui.yml file', () => {
    const result = getUIDataMerged('fr')
    expect(result.key).toBe('Value')
  })
})

describe('get-data applies corrections to translated variables', () => {
  let dd: DataDirectory
  const enDirBefore = languages.en.dir
  languages.ja = Object.assign({}, languages.en, {})

  beforeAll(() => {
    dd = new DataDirectory({
      data: {
        variables: {
          myproduct: {
            name: 'GitHub',
          },
          phases: {
            preview: '{% ifversion ghes < 3.16 %}beta{% else %}public preview{% endif %}',
          },
        },
      },
    })
    languages.en.dir = dd.root

    const jaTranslationsRoot = path.join(dd.root, 'translations', 'ja-JP')
    fs.mkdirSync(jaTranslationsRoot, { recursive: true })
    languages.ja.dir = jaTranslationsRoot
    new DataDirectory(
      {
        data: {
          variables: {
            myproduct: {
              // Translation corrupts the data keyword to データ.
              name: '{% データ variables.myproduct.name %}',
            },
            phases: {
              // Valid ifversion stays unchanged.
              preview: '{% ifversion ghes < 3.16 %}ベータ{% else %}パブリックプレビュー{% endif %}',
            },
          },
        },
      },
      jaTranslationsRoot,
    )
  })

  afterAll(() => {
    dd.destroy()
    languages.en.dir = enDirBefore
  })

  test('corrects corrupted Liquid keywords in translated variables', () => {
    {
      const result = getDataByLanguage('variables.myproduct.name', 'en')
      expect(result).toBe('GitHub')
    }
    {
      const result = getDataByLanguage('variables.myproduct.name', 'ja')
      expect(result).toBe('{% data variables.myproduct.name %}')
    }
  })

  test('leaves valid translated variables unchanged', () => {
    {
      const result = getDataByLanguage('variables.phases.preview', 'ja')
      expect(result).toBe(
        '{% ifversion ghes < 3.16 %}ベータ{% else %}パブリックプレビュー{% endif %}',
      )
    }
  })
})

describe('get-data rejects JavaScript frontmatter', () => {
  let dd: DataDirectory
  const enDirBefore = languages.en.dir
  const globals = globalThis as Record<string, unknown>
  // Reusables and variables share the same text, so they also share a gray-matter cache key.
  const jsFrontmatter = (language: string) =>
    `---${language}\n{ title: (globalThis.__getDataSideEffect = true, 'x') }\n---\nBody`

  beforeAll(() => {
    dd = new DataDirectory({
      data: {
        variables: {
          evil: {
            js: jsFrontmatter('js'),
            javascript: jsFrontmatter('javascript'),
          },
        },
        reusables: {
          evil_js: jsFrontmatter('js'),
          evil_javascript: jsFrontmatter('javascript'),
          yaml_frontmatter: '---\ntitle: Hello\n---\nYAML body',
        },
      },
    })
    languages.en.dir = dd.root
  })

  afterAll(() => {
    dd.destroy()
    languages.en.dir = enDirBefore
    delete globals.__getDataSideEffect
  })

  test.each(['js', 'javascript'])('does not evaluate ---%s frontmatter', (language) => {
    delete globals.__getDataSideEffect
    // Read twice, because gray-matter caches inputs and a repeat read must still throw.
    for (let i = 0; i < 2; i++) {
      expect(() => getDataByLanguage(`reusables.evil_${language}`, 'en')).toThrow(
        'JavaScript frontmatter is not allowed',
      )
      expect(() => getDataByLanguage(`variables.evil.${language}`, 'en')).toThrow(
        'JavaScript frontmatter is not allowed',
      )
    }
    expect(globals.__getDataSideEffect).toBeUndefined()
  })

  test('still strips YAML frontmatter from reusables', () => {
    expect(getDataByLanguage('reusables.yaml_frontmatter', 'en')).toBe('YAML body')
  })
})
