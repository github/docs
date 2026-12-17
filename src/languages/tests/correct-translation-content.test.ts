import { describe, expect, test } from 'vitest'
import { performance } from 'perf_hooks'

import { correctTranslatedContentStrings } from '@/languages/lib/correct-translation-content'
import { liquid } from '@/content-render/index'
import { allVersions } from '@/versions/lib/all-versions'
import { supported } from '@/versions/lib/enterprise-server-releases'
import shortVersionsMiddleware from '@/versions/middleware/short-versions'
import type { ExtendedRequest } from '@/types'

function fix(content: string, code: string, englishContent = '') {
  return correctTranslatedContentStrings(content, englishContent, {
    code,
    relativePath: 'test.md',
    skipOrphanStripping: true,
  })
}

const ghesVersion = `enterprise-server@${supported[0]}`

// A string fix can produce valid Liquid that still renders wrong for some version,
// such as a dropped separator or a branch that swallows the whole sentence.
// render evaluates a corrected string per version to catch those failures.
// Product names resolve from English data because tests load only en.
async function render(content: string, currentVersion: string) {
  const req = {} as ExtendedRequest
  req.context = {
    allVersions,
    currentVersion,
    currentVersionObj: allVersions[currentVersion],
    currentLanguage: 'en',
  }
  shortVersionsMiddleware(req, null, () => {})
  return (await liquid.parseAndRender(content, req.context)).trim()
}

describe('correctTranslatedContentStrings', () => {
  describe('misplaced endif in inline conditional', () => {
    test('[per-file] commit-signature-verification: endif moved before data tags', () => {
      function fixAt(content: string, code: string, relativePath: string) {
        return correctTranslatedContentStrings(content, '', {
          code,
          relativePath,
          skipOrphanStripping: true,
        })
      }
      const path = 'data/reusables/enterprise-migration-tool/commit-signature-verification.md'
      const broken =
        'contact {% ifversion fpt %}{% endif %}{% data variables.contact.contact_support_page %}{% else %}{% data variables.contact.contact_ent_support %}.'
      const fixed =
        'contact {% ifversion fpt %}{% data variables.contact.contact_support_page %}{% else %}{% data variables.contact.contact_ent_support %}{% endif %}.'
      expect(fixAt(broken, 'es', path)).toBe(fixed)
      expect(fixAt(fixed, 'es', path)).toBe(fixed)
      expect(fixAt(broken, 'es', 'data/reusables/other.md')).toBe(broken)
    })
  })

  describe('Spanish (es)', () => {
    test('fixes colon-prefix tags', () => {
      expect(fix('{%: ifversion ghec %}', 'es')).toBe('{% ifversion ghec %}')
    })

    test('fixes translated warning keyword', () => {
      expect(fix('{% advertencia %}', 'es')).toBe('')
      expect(fix('{% warning %}', 'es')).toBe('')
    })

    test('fixes translated data tag variants', () => {
      expect(fix('{% vulnerables variables.product.github %}', 'es')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{% datos variables.product.github %}', 'es')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{% de datos variables.product.github %}', 'es')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{% datos reusables.foo.bar %}', 'es')).toBe('{% data reusables.foo.bar %}')
      expect(fix('{% data reutilizables.foo.bar %}', 'es')).toBe('{% data reusables.foo.bar %}')
    })

    test('fixes extra Spanish word inserted around "de datos" and "de variables"', () => {
      expect(fix('{% uso de datos variables.product.github %}', 'es')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{% análisis de datos variables.product.github %}', 'es')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{%- uso de datos reusables.foo.bar %}', 'es')).toBe(
        '{%- data reusables.foo.bar %}',
      )

      expect(fix('{% de datos específico variables.product.github %}', 'es')).toBe(
        '{% data variables.product.github %}',
      )

      expect(fix('{% alerta de variables.product.github %}', 'es')).toBe(
        '{% data variables.product.github %}',
      )
    })

    test('fixes translated comment keyword', () => {
      expect(fix('{% comentario %}', 'es')).toBe('{% comment %}')
      expect(fix('{%- comentario %}', 'es')).toBe('{%- comment %}')
    })

    test('fixes translated if keyword', () => {
      expect(fix('{% si ghec %}', 'es')).toBe('{% if ghec %}')
    })

    test('fixes translated raw keyword variants', () => {
      expect(fix('{% sin procesar %}', 'es')).toBe('{% raw %}')
      expect(fix('{% %} sin procesar', 'es')).toBe('{% raw %}')
      expect(fix('{% sin formato }', 'es')).toBe('{% raw %}')
      expect(fix('{%sin formato}', 'es')).toBe('{% raw %}')
      expect(fix('{%  %sin formato }', 'es')).toBe('{% raw %}')
    })

    test('fixes translated glossary template', () => {
      expect(fix('{% para glosario en glosarios %}', 'es')).toBe('{% for glossary in glossaries %}')
      expect(fix('{{ glosario.term }}', 'es')).toBe('{{ glossary.term }}')
      expect(fix('{{ glosario.description }}', 'es')).toBe('{{ glossary.description }}')
      expect(fix('{{ glosario.descripción }}', 'es')).toBe('{{ glossary.description }}')
    })

    test('fixes o and y/o → or in ifversion tags', () => {
      expect(fix('{% ifversion fpt o ghec %}', 'es')).toBe('{% ifversion fpt or ghec %}')
      expect(fix('{% ifversion fpt y/o ghec %}', 'es')).toBe('{% ifversion fpt or ghec %}')
      expect(fix('{%- ifversion fpt o ghec %}', 'es')).toBe('{%- ifversion fpt or ghec %}')
      expect(fix('{% elsif fpt o ghec %}', 'es')).toBe('{% elsif fpt or ghec %}')
    })

    test('fixes no → not in ifversion tags', () => {
      expect(fix('{% ifversion no ghes %}', 'es')).toBe('{% ifversion not ghes %}')
      expect(fix('{%- ifversion no ghes %}', 'es')).toBe('{%- ifversion not ghes %}')
    })

    test('fixes translated for-loop keywords', () => {
      expect(fix('{%- para entrada en list %}', 'es')).toBe('{%- for entry in list %}')
      expect(fix('{%- para la entrada en list %}', 'es')).toBe('{%- for entry in list %}')
    })

    test('translates cuando → when in case statements', () => {
      expect(fix('{%- cuando "supported" %}', 'es')).toBe('{%- when "supported" %}')
    })

    test('fixes translated note block tags', () => {
      expect(fix('{% nota %}', 'es')).toBe('')
      expect(fix('{%- nota %}', 'es')).toBe('')
      expect(fix('{%- nota -%}', 'es')).toBe('')
    })

    test('fixes otra → else', () => {
      expect(fix('{% otra %}', 'es')).toBe('{% else %}')
      expect(fix('{%- otra %}', 'es')).toBe('{%- else %}')
    })

    test('fixes encabezados de fila → rowheaders', () => {
      expect(fix('{% encabezados de fila %}', 'es')).toBe('{% rowheaders %}')
      expect(fix('{%- encabezados de fila %}', 'es')).toBe('{%- rowheaders %}')
    })

    test('fixes icono → octicon', () => {
      expect(fix('{% icono "copilot" aria-hidden="true" aria-label="Copilot" %}', 'es')).toBe(
        '{% octicon "copilot" aria-hidden="true" aria-label="Copilot" %}',
      )
      expect(fix('{%- icono "check" %}', 'es')).toBe('{%- octicon "check" %}')
    })

    test('fixes alto → octicon', () => {
      expect(fix('{% alto "link-external":16 aria-label="link-external" %}', 'es')).toBe(
        '{% octicon "link-external":16 aria-label="link-external" %}',
      )
      expect(fix('{%- alto "check" %}', 'es')).toBe('{%- octicon "check" %}')
    })

    test('fixes octicon "bombilla" → octicon "light-bulb"', () => {
      expect(fix('{% octicon "bombilla" aria-label="The light-bulb icon" %}', 'es')).toBe(
        '{% octicon "light-bulb" aria-label="The light-bulb icon" %}',
      )
      expect(fix('{%- octicon "bombilla" aria-label="The light-bulb icon" %}', 'es')).toBe(
        '{%- octicon "light-bulb" aria-label="The light-bulb icon" %}',
      )
    })

    test('fixes capturar → capture', () => {
      expect(fix('{% capturar service_name %}runner{% endcapture %}', 'es')).toBe(
        '{% capture service_name %}runner{% endcapture %}',
      )
    })

    test('fixes para el modelo en → for model in', () => {
      expect(fix('{% para el modelo en tables.copilot.model-comparison %}', 'es')).toBe(
        '{% for model in tables.copilot.model-comparison %}',
      )
    })

    test('fixes multiple or-translations in single ifversion', () => {
      expect(fix('{% ifversion fpt o ghec o ghes %}', 'es')).toBe(
        '{% ifversion fpt or ghec or ghes %}',
      )
    })

    test('fixes datos reutilizables → data reusables', () => {
      expect(fix('{% datos reutilizables.profile.access_org %}', 'es')).toBe(
        '{% data reusables.profile.access_org %}',
      )
    })

    test('fixes siVersion → ifversion', () => {
      expect(fix('{% siVersion productos-ghas %}', 'es')).toBe('{% ifversion productos-ghas %}')
      expect(fix('{%- siVersion productos-ghas %}', 'es')).toBe('{%- ifversion productos-ghas %}')
    })

    test('fixes {% de escritorio %} → {% desktop %} (platform tab)', () => {
      expect(fix('{% de escritorio %}', 'es')).toBe('{% desktop %}')
      expect(fix('{%- de escritorio %}', 'es')).toBe('{%- desktop %}')
    })

    test('fixes fused {% variablesdatos.producto.X %} → {% data variables.product.X %}', () => {
      expect(fix('{% variablesdatos.producto.prodname_dotcom %}', 'es')).toBe(
        '{% data variables.product.prodname_dotcom %}',
      )
      expect(fix('{%- variablesdatos.producto.github %}', 'es')).toBe(
        '{%- data variables.product.github %}',
      )
      expect(fix('{%variablesdatos.producto.github%}', 'es')).toBe(
        '{% data variables.product.github%}',
      )
    })
  })

  describe('Japanese (ja)', () => {
    test('fixes translated data tags', () => {
      expect(fix('{% データ variables.product.github %}', 'ja')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{% データvariables.product.github %}', 'ja')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{% データ reusables.foo %}', 'ja')).toBe('{% data reusables.foo %}')
      expect(fix('{% データ変数.product.github %}', 'ja')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{% データ再利用可能な.foo %}', 'ja')).toBe('{% data reusables.foo %}')
      expect(fix('{% データ再利用可能.foo %}', 'ja')).toBe('{% data reusables.foo %}')
      expect(fix('{% データ再利用.foo %}', 'ja')).toBe('{% data reusables.foo %}')
    })

    test('fixes double-brace data corruption', () => {
      expect(fix('{% {{データ}} variables.product.github %}', 'ja')).toBe(
        '{% data variables.product.github %}',
      )
    })

    test('fixes note keyword', () => {
      expect(fix('{% メモ %}', 'ja')).toBe('')
      expect(fix('{%- メモ %}', 'ja')).toBe('')
    })

    test('fixes translated warning keyword', () => {
      expect(fix('{% 警告 %}', 'ja')).toBe('')
      expect(fix('{% warning %}', 'ja')).toBe('')
    })

    test('fixes Japanese or (または) in ifversion tags', () => {
      expect(fix('{% ifversion fpt または ghec %}', 'ja')).toBe('{% ifversion fpt or ghec %}')
      expect(fix('{%- ifversion fpt または ghec %}', 'ja')).toBe('{%- ifversion fpt or ghec %}')
    })

    test('fixes translated command-palette flag name', () => {
      expect(fix('{% ifversion コマンド パレット %}', 'ja')).toBe('{% ifversion command-palette %}')
      expect(fix('{%- ifversion コマンド パレット %}', 'ja')).toBe(
        '{%- ifversion command-palette %}',
      )
      expect(fix('{% ifversion command-palette %}', 'ja')).toBe('{% ifversion command-palette %}')
    })

    test('fixes trailing quote on YAML value', () => {
      expect(fix('  asked_too_many_times: some value"  ', 'ja')).toBe(
        '  asked_too_many_times: some value',
      )
    })

    test('fixes translated endcase', () => {
      expect(fix('{%- エンドケース -%}', 'ja')).toBe('{%- endcase -%}')
      expect(fix('{% エンドケース %}', 'ja')).toBe('{% endcase %}')
    })

    test('fixes translated else', () => {
      expect(fix('{%- それ以外の場合 %}', 'ja')).toBe('{%- else %}')
      expect(fix('{% それ以外の場合 %}', 'ja')).toBe('{% else %}')
    })

    test('fixes translated comment/endcomment', () => {
      expect(fix('{%- コメント %}', 'ja')).toBe('{%- comment %}')
      expect(fix('{% コメント %}', 'ja')).toBe('{% comment %}')
      expect(fix('{%- 終了コメント %}', 'ja')).toBe('{%- endcomment %}')
      expect(fix('{% 終了コメント %}', 'ja')).toBe('{% endcomment %}')
    })

    test('adds missing when keyword for English strings', () => {
      expect(fix('{%- "supported" %}', 'ja')).toBe('{%- when "supported" %}')
      expect(fix('{% "not_supported" %}', 'ja')).toBe('{% when "not_supported" %}')
      expect(fix('{%- "preview" %}', 'ja')).toBe('{%- when "preview" %}')
    })

    test('adds missing when keyword for Japanese strings', () => {
      expect(fix('{%- "サポートされている" %}', 'ja')).toBe('{%- when "supported" %}')
      expect(fix('{%- "サポートされていません" %}', 'ja')).toBe('{%- when "not_supported" %}')
      expect(fix('{%- "プレビュー" %}', 'ja')).toBe('{%- when "preview" %}')
    })

    test('preserves trim syntax when adding when keyword', () => {
      expect(fix('{% "supported" %}', 'ja')).toBe('{% when "supported" %}')
      expect(fix('{%- "supported" %}', 'ja')).toBe('{%- when "supported" %}')
    })

    test('fixes empty trim tag before C', () => {
      expect(fix('{%- %}C', 'ja')).toBe('{%- when "closing-down" %}C')
    })

    test('fixes translated for-loops with の', () => {
      expect(fix('{%- tables.copilot.ides の version -%}', 'ja')).toBe(
        '{%- for version in tables.copilot.ides -%}',
      )
      expect(fix('{% groupVersions の ver %}', 'ja')).toBe('{% for ver in groupVersions %}')
    })

    test('fixes for-loop variant with の outside tag', () => {
      expect(fix('{%- tables.copilot.ides %} のversionの場合', 'ja')).toBe(
        '{%- for version in tables.copilot.ides %}',
      )
    })

    test('fixes translated variable names', () => {
      expect(fix('{{ バージョン }}', 'ja')).toBe('{{ version }}')
      expect(fix('{{ 言語 }}', 'ja')).toBe('{{ language }}')
    })

    test('fixes translated assign keyword', () => {
      expect(fix('{%- 言語を割り当てる = "ja" %}', 'ja')).toBe('{%- assign language = "ja" %}')
    })

    test('fixes rearranged assign with を割り当てる', () => {
      expect(fix('{%- featureData = entry.features %} を割り当てる', 'ja')).toBe(
        '{%- assign featureData = entry.features %}',
      )
    })

    test('strips stray の割り当て and の場合', () => {
      expect(fix('{%- assign x = y -%} の割り当て', 'ja')).toBe('{%- assign x = y -%}')
      expect(fix('{%- if featureData.overview %} の場合', 'ja')).toBe(
        '{%- if featureData.overview %}',
      )
      expect(fix('{%- featureData.overview %} の場合', 'ja')).toBe('{%- if featureData.overview %}')
      expect(fix('{%- roleColumns = "read,admin" | split: "," -%} の割り当て', 'ja')).toBe(
        '{%- assign roleColumns = "read,admin" | split: "," -%}',
      )
      expect(fix("{%- assign currentDate = 'now' | date: '%s' %} の割り当て", 'ja')).toBe(
        "{%- assign currentDate = 'now' | date: '%s' %}",
      )
    })

    test('strips の割り当て inside an assign tag', () => {
      const broken =
        '{%- roleColumns = "read,triage,write,maintain,admin" の割り当て | split: "," -%}'
      const fixed = '{%- assign roleColumns = "read,triage,write,maintain,admin" | split: "," -%}'
      expect(fix(broken, 'ja')).toBe(fixed)
      expect(fix('{%- featureKey = x の割り当て -%}', 'ja')).toBe('{%- assign featureKey = x -%}')
      expect(
        fix('{%- if featureData.overview の場合 または featureData.details の場合 %}', 'ja'),
      ).toBe('{%- if featureData.overview or featureData.details %}')
    })

    test('preserves の割り当て and の場合 in quoted Liquid values', () => {
      const tags = [
        '{% assign label = "既存のissueの割り当て" %}',
        '{% assign label = "既存の issue の割り当て" %}',
        "{% assign label = 'AWS S3 の場合' %}",
      ]
      for (const tag of tags) {
        expect(fix(tag, 'ja')).toBe(tag)
      }
    })

    test('preserves の場合 and の割り当て in prose', () => {
      const prose = [
        '* AWS S3 の場合は、次の環境変数を設定します。',
        '#### 既存の issue の割り当て',
        '{% data variables.product.prodname_dotcom %} の場合は、',
      ]
      for (const line of prose) {
        expect(fix(line, 'ja')).toBe(line)
      }
    })

    test('adds missing if keyword', () => {
      expect(fix('{%- featureData.overview %}', 'ja')).toBe('{%- if featureData.overview %}')
      expect(fix('{% entry.hasNote %}', 'ja')).toBe('{% if entry.hasNote %}')
    })

    test('adds missing assign keyword', () => {
      expect(fix('{%- featureKey = "copilot" %}', 'ja')).toBe(
        '{%- assign featureKey = "copilot" %}',
      )
      expect(fix('{%- supportLevel = entry.support -%}', 'ja')).toBe(
        '{%- assign supportLevel = entry.support -%}',
      )
    })

    test('fixes garbled endif with percent placed after keyword', () => {
      expect(fix('some content\n{ endif% %}\nmore', 'ja')).toBe('some content\n{% endif %}\nmore')
    })

    test('fixes truncated それ以外の → else', () => {
      expect(fix('{% それ以外の %}', 'ja')).toBe('{% else %}')
      expect(fix('{%- それ以外の %}', 'ja')).toBe('{%- else %}')
    })

    test('fixes further-truncated それ以外 → else', () => {
      expect(fix('{% それ以外 %}', 'ja')).toBe('{% else %}')
      expect(fix('{%- それ以外 %}', 'ja')).toBe('{%- else %}')
    })

    test('fixes それ以外の場合 ifversion X → elsif X', () => {
      expect(fix('{% それ以外の場合 ifversion codeql-rust-public-preview %}', 'ja')).toBe(
        '{% elsif codeql-rust-public-preview %}',
      )
      expect(fix('{% それ以外の場合 ifversion codeql-rust-public-preview%}', 'ja')).toBe(
        '{% elsif codeql-rust-public-preview %}',
      )
    })

    test('fixes 行ヘッダー → rowheaders', () => {
      expect(fix('{% 行ヘッダー %}', 'ja')).toBe('{% rowheaders %}')
      expect(fix('{%- 行ヘッダー %}', 'ja')).toBe('{%- rowheaders %}')
    })

    test('fixes ウィンドウズ → windows', () => {
      expect(fix('{% ウィンドウズ %}', 'ja')).toBe('{% windows %}')
      expect(fix('{%- ウィンドウズ %}', 'ja')).toBe('{%- windows %}')
    })

    test('fixes ウィンドウ (without ズ) → windows', () => {
      expect(fix('{% ウィンドウ %}', 'ja')).toBe('{% windows %}')
      expect(fix('{%- ウィンドウ %}', 'ja')).toBe('{%- windows %}')
    })
  })

  describe('Portuguese (pt)', () => {
    test('fixes translated warning keyword', () => {
      expect(fix('{% aviso %}', 'pt')).toBe('')
      expect(fix('{% warning %}', 'pt')).toBe('')
    })

    test('strips stray unclosed {% vscode %} opener with no English counterpart', () => {
      expect(
        fix(
          'Você está usando as versões mais recentes do {% vscode %} Você pode alternar os modelos.',
          'pt',
          'You are using the latest releases of Visual Studio Code.',
        ),
      ).toBe('Você está usando as versões mais recentes do Você pode alternar os modelos.')

      expect(
        fix('{% vscode %}Conteúdo{% endvscode %}', 'pt', 'You are using the latest releases.'),
      ).toBe('{% vscode %}Conteúdo{% endvscode %}')

      expect(fix('{% vscode %}Conteúdo', 'pt', '{% vscode %}Content')).toBe('{% vscode %}Conteúdo')

      expect(
        fix('a {% vscode %} b {% vscode %} c', 'pt', 'You are using the latest releases.'),
      ).toBe('a b c')
    })

    test('fixes translated data tags', () => {
      expect(fix('{% dados variables.product.github %}', 'pt')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{% de dados variables.product.github %}', 'pt')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{% dados reusables.foo %}', 'pt')).toBe('{% data reusables.foo %}')
      expect(fix('{{% dados variables.product.github %}', 'pt')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{{% datas variables.product.github %}', 'pt')).toBe(
        '{% data variables.product.github %}',
      )
    })

    test('fixes en-dash in trim modifier', () => {
      // U+2013 appears where the Liquid trim hyphen belongs.
      expect(fix('{%– ifversion projects-v1 %}', 'pt')).toBe('{%- ifversion projects-v1 %}')
      expect(fix('{%– endif %}', 'pt')).toBe('{%- endif %}')
    })

    test('fixes Portuguese não (not) in ifversion tags', () => {
      expect(fix('{% ifversion não ghes %}', 'pt')).toBe('{% ifversion not ghes %}')
      expect(fix('{%- ifversion não ghes %}', 'pt')).toBe('{%- ifversion not ghes %}')
      expect(fix('{% ifversion not ghes %}', 'pt')).toBe('{% ifversion not ghes %}')
    })

    test('fixes datavariables / dadosvariables (no space)', () => {
      expect(fix('{% datavariables.product.github %}', 'pt')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{%- datavariables.product.github %}', 'pt')).toBe(
        '{%- data variables.product.github %}',
      )
      expect(fix('{% dadosvariables.product.github %}', 'pt')).toBe(
        '{% data variables.product.github %}',
      )
    })

    test('fixes garbled "de ifversion" tags', () => {
      expect(
        fix(
          '{% codeql-rust-available de ifversion %} A {% mais %} de codeql-rust-public-preview de ifversion B {% endif %}',
          'pt',
        ),
      ).toBe(
        '{% ifversion codeql-rust-available %} A {% elsif codeql-rust-public-preview %} B {% endif %}',
      )
      expect(fix('{% ifversion codeql-rust-available %} A {% endif %}', 'pt')).toBe(
        '{% ifversion codeql-rust-available %} A {% endif %}',
      )
    })

    test('fixes translated else variants', () => {
      expect(fix('{% senão %}', 'pt')).toBe('{% else %}')
      expect(fix('{%- senão %}', 'pt')).toBe('{%- else %}')
      expect(fix('{% mais %}', 'pt')).toBe('{% else %}')
      expect(fix('{%- mais %}', 'pt')).toBe('{%- else %}')
    })

    test('fixes translated if keyword', () => {
      expect(fix('{% se ghec %}', 'pt')).toBe('{% if ghec %}')
    })

    test('fixes translated assign keyword', () => {
      expect(fix('{% atribuir x = y %}', 'pt')).toBe('{% assign x = y %}')
    })

    test('fixes translated raw keyword', () => {
      expect(fix('{% %} bruto', 'pt')).toBe('{% raw %}')
    })

    test('fixes %de dados patterns', () => {
      expect(fix('{% %de dados reusables.foo %}', 'pt')).toBe('{% data reusables.foo %}')
      expect(fix('{% %de dados variables.product.github %}', 'pt')).toBe(
        '{% data variables.product.github %}',
      )
    })

    test('fixes móvel keyword', () => {
      expect(fix('{% %móvel }', 'pt')).toBe('{% mobile %}')
    })

    test('fixes ou → or in ifversion tags', () => {
      expect(fix('{% ifversion fpt ou ghec %}', 'pt')).toBe('{% ifversion fpt or ghec %}')
      expect(fix('{%- elsif fpt ou ghec %}', 'pt')).toBe('{%- elsif fpt or ghec %}')
    })

    test('fixes ou → or in if tags', () => {
      expect(fix('{% if condition ou other %}', 'pt')).toBe('{% if condition or other %}')
    })

    test('fixes multi-plan word-order swap with ou (ghes ifversion ou ghec)', () => {
      expect(fix('{% ghes ifversion ou ghec %}', 'pt')).toBe('{% ifversion ghes or ghec %}')
      expect(fix('{%- ghes ifversion ou ghec %}', 'pt')).toBe('{%- ifversion ghes or ghec %}')
      expect(fix('{% fpt ifversion ou ghec %}', 'pt')).toBe('{% ifversion fpt or ghec %}')
      expect(fix('{% ghec ifversion ou ghes %}', 'pt')).toBe('{% ifversion ghec or ghes %}')
    })

    test('fixes fully translated reutilizáveis reusables path', () => {
      expect(fix('{% dados reutilizáveis.repositórios.reaction_list %}', 'pt')).toBe(
        '{% data reusables.repositories.reaction_list %}',
      )
      expect(fix('{% dados reutilizáveis.foo.bar %}', 'pt')).toBe('{% data reusables.foo.bar %}')
    })

    test('fixes translated repositórios path segment', () => {
      expect(fix('{% data reusables.repositórios.reaction_list %}', 'pt')).toBe(
        '{% data reusables.repositories.reaction_list %}',
      )
    })

    test('fixes variáveis de dados → data variables', () => {
      expect(fix('{% variáveis de dados.release-phases.public_preview %}', 'pt')).toBe(
        '{% data variables.release-phases.public_preview %}',
      )
      expect(fix('{% variáveis de dados product.github %}', 'pt')).toBe(
        '{% data variables product.github %}',
      )
    })

    test('fixes dados variáveis → data variables', () => {
      expect(fix('{% dados variáveis.produto.prodname_pro %}', 'pt')).toBe(
        '{% data variables.product.prodname_pro %}',
      )
    })

    test('fixes translated produto path segment inside variables.', () => {
      expect(fix('{% data variáveis.produto.prodname_ghe_cloud %}', 'pt')).toBe(
        '{% data variables.product.prodname_ghe_cloud %}',
      )
      expect(fix('{% data variables.produto.prodname_github_codespaces %}', 'pt')).toBe(
        '{% data variables.product.prodname_github_codespaces %}',
      )
      expect(fix('{% data variables.product.prodname_pro %}', 'pt')).toBe(
        '{% data variables.product.prodname_pro %}',
      )
      expect(fix('Veja myvariables.produto.exemplo para detalhes.', 'pt')).toBe(
        'Veja myvariables.produto.exemplo para detalhes.',
      )
    })

    test('fixes janelas → windows', () => {
      expect(fix('{% janelas %}', 'pt')).toBe('{% windows %}')
      expect(fix('{%- janelas %}', 'pt')).toBe('{%- windows %}')
    })

    test('fixes observação → note', () => {
      expect(fix('{% observação %}', 'pt')).toBe('')
      expect(fix('{%- observação %}', 'pt')).toBe('')
    })

    test('fixes comentário → comment', () => {
      expect(fix('{% comentário %}', 'pt')).toBe('{% comment %}')
      expect(fix('{%- comentário %}', 'pt')).toBe('{%- comment %}')
    })

    test('fixes nota de fim → endnote', () => {
      expect(fix('{% nota de fim %}', 'pt')).toBe('')
      expect(fix('{%- nota de fim %}', 'pt')).toBe('')
    })

    test('fixes Dados variables → data variables', () => {
      expect(fix('{% Dados variables.product.github %}', 'pt')).toBe(
        '{% data variables.product.github %}',
      )
    })

    test('fixes fully translated audit_log reusable path', () => {
      expect(
        fix(
          '{% dados agrupados por categoria.complemento.audit_log.reference-grouped-by-category %}',
          'pt',
        ),
      ).toBe('{% data reusables.audit_log.reference-grouped-by-category %}')
    })

    describe('2FA intro missing endif', () => {
      function fixAt(content: string, relativePath: string) {
        return correctTranslatedContentStrings(content, '', {
          code: 'pt',
          relativePath,
          skipOrphanStripping: true,
        })
      }
      const sentence =
        'tornando mais difícil para os atores mal-intencionados acessarem os repositórios e as configurações de uma organização.'

      test('appends endif in requiring-two-factor-authentication-in-your-organization intro', () => {
        const broken = `{% ifversion fpt or ghec %}membros e gerentes de cobrança{% else %}membros ativem a autenticação de dois fatores, ${sentence}`
        expect(
          fixAt(
            broken,
            'organizations/keeping-your-organization-secure/managing-two-factor-authentication-for-your-organization/requiring-two-factor-authentication-in-your-organization.md',
          ),
        ).toBe(`${broken}{% endif %}`)
      })

      test('leaves the same sentence alone in other files', () => {
        const text = `* Exigir 2FA, ${sentence}{% ifversion ghec %} x{% endif %} Para obter mais informações.`
        expect(
          fixAt(text, 'code-security/tutorials/secure-your-organization/prevent-data-leaks.md'),
        ).toBe(text)
      })
    })
  })

  describe('Chinese (zh)', () => {
    test('fixes translated warning keyword', () => {
      expect(fix('{% 警告 %}', 'zh')).toBe('')
      expect(fix('{% warning %}', 'zh')).toBe('')
    })

    test('fixes translated endwarning keyword', () => {
      expect(fix('{% 结束警告 %}', 'zh')).toBe('')
      expect(fix('{% endwarning %}', 'zh')).toBe('')
    })

    test('fixes translated data tags', () => {
      expect(fix('{% 数据variables.product.github %}', 'zh')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{% 数据 variables.product.github %}', 'zh')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{% 数据可重用s.foo %}', 'zh')).toBe('{% data reusables.foo %}')
      expect(fix('{%数据variables.product.github%}', 'zh')).toBe(
        '{% data variables.product.github%}',
      )
      expect(fix('{%数据 variables.product.github%}', 'zh')).toBe(
        '{% data variables.product.github%}',
      )
    })

    test('fixes translated else and raw', () => {
      expect(fix('{% 其他 %}', 'zh')).toBe('{% else %}')
      expect(fix('{%- 其他 %}', 'zh')).toBe('{%- else %}')
      expect(fix('{% 原始 %}', 'zh')).toBe('{% raw %}')
      expect(fix('{%- 原始 %}', 'zh')).toBe('{%- raw %}')
    })

    test('fixes Chinese if keyword', () => {
      expect(fix('{ 如果 ghec %}', 'zh')).toBe('{% if ghec %}')
    })

    test('fixes translated flag names in ifversion tags', () => {
      expect(fix('{% ifversion 命令面板 %}', 'zh')).toBe('{% ifversion command-palette %}')
      expect(fix('{%- ifversion 命令面板 %}', 'zh')).toBe('{%- ifversion command-palette %}')
      expect(fix('{% ifversion 子问题 %}', 'zh')).toBe('{% ifversion sub-issues %}')
      expect(fix('{%- ifversion 子问题 %}', 'zh')).toBe('{%- ifversion sub-issues %}')
      expect(fix('{% ifversion 问题类型 %}', 'zh')).toBe('{% ifversion issue-types %}')
      expect(fix('{%- ifversion 问题类型 %}', 'zh')).toBe('{%- ifversion issue-types %}')
      expect(fix('{% ifversion command-palette %}', 'zh')).toBe('{% ifversion command-palette %}')
      expect(fix('{% ifversion sub-issues %}', 'zh')).toBe('{% ifversion sub-issues %}')
      expect(fix('{% ifversion issue-types %}', 'zh')).toBe('{% ifversion issue-types %}')
    })

    test('fixes stray Chinese then merged with HTML', () => {
      expect(fix('，则为 {%<div>', 'zh')).toBe('<div>')
    })

    test('fixes 或 → or in ifversion tags', () => {
      expect(fix('{% ifversion fpt 或 ghec %}', 'zh')).toBe('{% ifversion fpt or ghec %}')
      expect(fix('{%- elsif fpt 或 ghec %}', 'zh')).toBe('{%- elsif fpt or ghec %}')
    })

    test('fixes 否则 → else', () => {
      expect(fix('{% 否则 %}', 'zh')).toBe('{% else %}')
      expect(fix('{%- 否则 %}', 'zh')).toBe('{%- else %}')
    })

    test('fixes 行标题 → rowheaders', () => {
      expect(fix('{% 行标题 %}', 'zh')).toBe('{% rowheaders %}')
      expect(fix('{%- 行标题 %}', 'zh')).toBe('{%- rowheaders %}')
    })

    test('fixes 结束表头列 → endrowheaders', () => {
      expect(fix('{% 结束表头列 %}', 'zh')).toBe('{% endrowheaders %}')
      expect(fix('{%- 结束表头列 %}', 'zh')).toBe('{%- endrowheaders %}')
      expect(fix('{% endrowheaders %}', 'zh')).toBe('{% endrowheaders %}')
    })

    test('fixes 数据变量 → data variables', () => {
      expect(fix('{% 数据变量.product.github %}', 'zh')).toBe('{% data variables.product.github %}')
    })

    test('fixes 数据变量 with no leading space (`{%数据变量.`)', () => {
      expect(fix('{%数据变量.enterprise.management_console%}', 'zh')).toBe(
        '{% data variables.enterprise.management_console%}',
      )
      expect(fix('{%-数据变量.product.github %}', 'zh')).toBe(
        '{%- data variables.product.github %}',
      )
    })

    test('fixes {% 捕获 X %} → {% capture X %} (translated capture tag)', () => {
      expect(fix('{% 捕获 myvar %}', 'zh')).toBe('{% capture myvar %}')
      expect(fix('{% 捕获myvar %}', 'zh')).toBe('{% capture myvar %}')
      expect(fix('{%- 捕获 myvar -%}', 'zh')).toBe('{%- capture myvar -%}')
      expect(fix('{%- 捕获myvar %}', 'zh')).toBe('{%- capture myvar %}')
    })

    test('[per-file] azure-vnet: premature endif leaves orphan else', () => {
      function fixAt(content: string, code: string, relativePath: string) {
        return correctTranslatedContentStrings(content, '', {
          code,
          relativePath,
          skipOrphanStripping: true,
        })
      }
      const path = 'data/reusables/actions/azure-vnet-creating-network-configuration-prereqs.md'
      const broken =
        '可以{% ifversion ghec%}在企业或组织级别{% endif %}在组织级别{% else %}创建网络配置，从而将 Azure 虚拟网络 (VNET) 用于专用网络。'
      const fixed =
        '可以{% ifversion ghec %}在企业或组织级别{% else %}在组织级别{% endif %}创建网络配置，从而将 Azure 虚拟网络 (VNET) 用于专用网络。'
      expect(fixAt(broken, 'zh', path)).toBe(fixed)
      expect(fixAt(fixed, 'zh', path)).toBe(fixed)
    })

    test('[per-file] ghas-ghec: scrambled ifversion with stray elsif after endif', () => {
      function fixAt(content: string, code: string, relativePath: string) {
        return correctTranslatedContentStrings(content, '', {
          code,
          relativePath,
          skipOrphanStripping: true,
        })
      }
      const path = 'data/reusables/gated-features/ghas-ghec.md'
      const broken =
        '适用于{% data variables.product.prodname_team %}上的{% ifversion fpt or ghec %}账户以及{% data variables.product.prodname_ghe_server %}{% endif %}上的{% data variables.product.prodname_ghe_cloud %}{% elsif ghes %}账户。'
      const fixed =
        '适用于{% ifversion fpt or ghec %}{% data variables.product.prodname_team %}和{% data variables.product.prodname_ghe_cloud %}上的账户{% elsif ghes %}{% data variables.product.prodname_ghe_server %}上的账户{% endif %}。'
      expect(fixAt(broken, 'zh', path)).toBe(fixed)
      expect(fixAt(fixed, 'zh', path)).toBe(fixed)
    })

    test('[per-file] scim/after-you-configure-saml: ifversion opener dropped leaving orphan else', () => {
      function fixAt(content: string, code: string, relativePath: string) {
        return correctTranslatedContentStrings(content, '', {
          code,
          relativePath,
          skipOrphanStripping: true,
        })
      }
      const path = 'data/reusables/scim/after-you-configure-saml.md'
      const broken =
        '{% data variables.product.github %}{% else %}{% data variables.location.product_location_enterprise %}{% endif %} 上的{% ifversion fpt or ghec %}企业资源'
      const fixed =
        '{% ifversion fpt or ghec %}{% data variables.product.github %} 上的企业资源{% else %}{% data variables.location.product_location_enterprise %}{% endif %}'
      expect(fixAt(broken, 'zh', path)).toBe(fixed)
      expect(fixAt(fixed, 'zh', path)).toBe(fixed)
    })

    test('[per-file] consider-usernames: ifversion ghec opener dropped leaving orphan elsif', () => {
      function fixAt(content: string, code: string, relativePath: string) {
        return correctTranslatedContentStrings(content, '', {
          code,
          relativePath,
          skipOrphanStripping: true,
        })
      }
      const path =
        'data/reusables/enterprise_user_management/consider-usernames-for-external-authentication.md'
      const broken =
        '企业中 {% data variables.product.github %}{% elsif ghes %} 上 {% data variables.location.product_location %}{% endif %} 上每个新个人帐户 {% ifversion ghec %} 的用户名。'
      const fixed =
        '{% ifversion ghec %}企业中 {% data variables.product.github %}{% elsif ghes %} 上 {% data variables.location.product_location %}{% endif %} 上每个新个人帐户的用户名。'
      expect(fixAt(broken, 'zh', path)).toBe(fixed)
      expect(fixAt(fixed, 'zh', path)).toBe(fixed)
    })
  })

  describe('Russian (ru)', () => {
    test('fixes AUTOTITLE with guillemets', () => {
      expect(fix('[«AUTOTITLE»](/path)', 'ru')).toBe('[AUTOTITLE](/path)')
    })

    test('fixes АВТОЗАГОЛОВОК (translated AUTOTITLE)', () => {
      expect(fix('[АВТОЗАГОЛОВОК](/path/to/article)', 'ru')).toBe('[AUTOTITLE](/path/to/article)')
    })

    test('fixes Liquid-embedded lowercase autotitle anchor (`[{% autoTITLE](`)', () => {
      expect(fix('[{% autoTITLE](/path/to/article)', 'ru')).toBe('[AUTOTITLE](/path/to/article)')
    })

    test('fixes translated data tag variants', () => {
      expect(fix('{% данных variables.product.github %}', 'ru')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{% данных, variables.product.github %}', 'ru')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{% данными variables.product.github %}', 'ru')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{% данных организации variables.product.github %}', 'ru')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{% данным variables.product.github %}', 'ru')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{% данные variables.product.github %}', 'ru')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{% данных reusables.foo %}', 'ru')).toBe('{% data reusables.foo %}')
      expect(fix('{% данные reusables.foo %}', 'ru')).toBe('{% data reusables.foo %}')
    })

    test('fixes fully translated "data reusables" tag prefixes', () => {
      expect(fix('{% данных, многократно используемых.copilot.jetbrains-settings %}', 'ru')).toBe(
        '{% data reusables.copilot.jetbrains-settings %}',
      )
      expect(
        fix('{% данных, которые можно использовать повторно.projects.what-gets-copied %}', 'ru'),
      ).toBe('{% data reusables.projects.what-gets-copied %}')
      expect(fix('{% data reusables.copilot.foo %}', 'ru')).toBe('{% data reusables.copilot.foo %}')
    })

    test('fixes broadened данных. pattern', () => {
      expect(fix('{% данных.product.github %}', 'ru')).toBe('{% data variables.product.github %}')
    })

    test('fixes переменных данных pattern', () => {
      expect(fix('{% переменных данных.product.github %}', 'ru')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{% data переменных.product.github %}', 'ru')).toBe(
        '{% data variables.product.github %}',
      )
    })

    test('fixes dot-prefix paths', () => {
      expect(fix('{% .dependency-review.foo %}', 'ru')).toBe(
        '{% data variables.dependency-review.foo %}',
      )
      expect(fix('{% .code-scanning.foo %}', 'ru')).toBe('{% data variables.code-scanning.foo %}')
      expect(fix('{%.dependency-review.foo %}', 'ru')).toBe(
        '{% data variables.dependency-review.foo %}',
      )
      expect(fix('{%.copilot.foo %}', 'ru')).toBe('{% data variables.copilot.foo %}')
    })

    test('fixes stray punctuation in data tags', () => {
      expect(fix('{% данных" variables.product.github %}', 'ru')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{%" variables.product.github %}', 'ru')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{%, variables.product.github %}', 'ru')).toBe(
        '{% data variables.product.github %}',
      )
    })

    test('fixes октикона → octicon', () => {
      expect(fix('{% октикона "плюс" aria-label="plus" %}', 'ru')).toBe(
        '{% octicon "plus" aria-label="plus" %}',
      )
      expect(fix('{%- октикона "plus" %}', 'ru')).toBe('{%- octicon "plus" %}')
      expect(fix('{% octicon "plus" %}', 'ru')).toBe('{% octicon "plus" %}')
    })

    test('fixes translated raw/endraw', () => {
      expect(fix('{% необработанного %}', 'ru')).toBe('{% raw %}')
      expect(fix('{%- необработанного %}', 'ru')).toBe('{%- raw %}')
      expect(fix('{% необработанные %}', 'ru')).toBe('{% raw %}')
      expect(fix('{%- необработанные %}', 'ru')).toBe('{%- raw %}')
      expect(fix('{% необработанный %}', 'ru')).toBe('{% raw %}')
      expect(fix('{%- необработанный %}', 'ru')).toBe('{%- raw %}')
      expect(fix('{% сырой %}', 'ru')).toBe('{% raw %}')
      expect(fix('{%- сырой %}', 'ru')).toBe('{%- raw %}')
      expect(fix('{% нарисовать %}', 'ru')).toBe('{% endraw %}')
      expect(fix('{%- нарисовать %}', 'ru')).toBe('{%- endraw %}')
      expect(fix('{% запроса %}', 'ru')).toBe('{% endraw %}')
      expect(fix('{%- запроса %}', 'ru')).toBe('{%- endraw %}')
    })

    test('fixes translated or (или) in ifversion tags', () => {
      expect(fix('{%- ifversion fpt или ghec %}', 'ru')).toBe('{%- ifversion fpt or ghec %}')
      expect(fix('{% ifversion fpt или ghec %}', 'ru')).toBe('{% ifversion fpt or ghec %}')
      expect(fix('{% ifversion ghec или fpt %}', 'ru')).toBe('{% ifversion ghec or fpt %}')
      expect(fix('{% elsif ghec или ghes %}', 'ru')).toBe('{% elsif ghec or ghes %}')
      expect(fix('{% ghes или ghec %}', 'ru')).toBe('{% ifversion ghes or ghec %}')
    })

    test('fixes translated not (не)', () => {
      expect(fix('{% ifversion не ghes %}', 'ru')).toBe('{% ifversion not ghes %}')
    })

    test('fixes translated else variants', () => {
      expect(fix('{% еще %}', 'ru')).toBe('{% else %}')
      expect(fix('{%- еще %}', 'ru')).toBe('{%- else %}')
      expect(fix('{% ещё %}', 'ru')).toBe('{% else %}')
      expect(fix('{%- ещё %}', 'ru')).toBe('{%- else %}')
    })

    test('fixes конец as context-aware end tag', () => {
      expect(fix('{% raw %}some content{% конец %}', 'ru')).toBe(
        '{% raw %}some content{% endraw %}',
      )
      expect(fix('{% конец %}', 'ru')).toBe('{% endif %}')
      expect(fix('{%- конец %}', 'ru')).toBe('{%- endif %}')
    })

    test('fixes конец для → endfor', () => {
      expect(fix('{%- конец для %}', 'ru')).toBe('{%- endfor %}')
    })

    test('does not consume an unrelated конец when an earlier raw block is already closed', () => {
      expect(
        fix('{% raw %}some content{% endraw %} text {% ifversion x %}more{% конец %}', 'ru'),
      ).toBe('{% raw %}some content{% endraw %} text {% ifversion x %}more{% endif %}')
      expect(
        fix(
          '{% raw %}a{% endraw %} mid {% raw %}b{% конец %} tail {% ifversion y %}z{% конец %}',
          'ru',
        ),
      ).toBe('{% raw %}a{% endraw %} mid {% raw %}b{% endraw %} tail {% ifversion y %}z{% endif %}')
    })

    test('fixes заголовки строк → rowheaders', () => {
      expect(fix('{% заголовки строк %}', 'ru')).toBe('{% rowheaders %}')
      expect(fix('{%- заголовки строк %}', 'ru')).toBe('{%- rowheaders %}')
    })

    test('fixes windowsTerminal → windowsterminal', () => {
      expect(fix('{% windowsTerminal %}', 'ru')).toBe('{% windowsterminal %}')
      expect(fix('{%- windowsTerminal %}', 'ru')).toBe('{%- windowsterminal %}')
    })

    test('fixes командная палитра ifversion → ifversion command-palette', () => {
      expect(fix('{%- командная палитра ifversion %}', 'ru')).toBe(
        '{%- ifversion command-palette %}',
      )
      expect(fix('{% командная палитра ifversion %}', 'ru')).toBe('{% ifversion command-palette %}')
      expect(fix('{%- командная палитра ifversion -%}', 'ru')).toBe(
        '{%- ifversion command-palette -%}',
      )
    })

    test('fixes translated feature flag names', () => {
      expect(fix('обязательный-2fa-dotcom-участник', 'ru')).toBe(
        'mandatory-2fa-dotcom-contributors',
      )
      expect(fix('обязательный-2fa-участник-2023', 'ru')).toBe('mandatory-2fa-contributors-2023')
    })

    test('fixes other translated keywords', () => {
      expect(fix('{% конечным %}', 'ru')).toBe('{% endif %}')
      expect(fix('{%- конечным %}', 'ru')).toBe('{%- endif %}')
      expect(fix('{% примечание %}', 'ru')).toBe('')
      expect(fix('{%- примечание %}', 'ru')).toBe('')
      expect(fix('{% конечных головщиков %}', 'ru')).toBe('{% endrowheaders %}')
      expect(fix('{% эндкёрл %}', 'ru')).toBe('{% endcurl %}')
      expect(fix('{%- эндкёрл %}', 'ru')).toBe('{%- endcurl %}')
      expect(fix('{% Эльсиф %}', 'ru')).toBe('{% else %}')
      expect(fix('{%- Эльсиф %}', 'ru')).toBe('{%- else %}')
    })

    test('fixes translated reusable paths', () => {
      expect(fix('{% повторно используемых данных.foo %}', 'ru')).toBe('{% data reusables.foo %}')
      expect(fix('{% данных для повторного использования.foo %}', 'ru')).toBe(
        '{% data reusables.foo %}',
      )
    })

    test('fixes double quotes in Russian YAML (via generic)', () => {
      expect(fix('href=""https://example.com"', 'ru')).toBe('href="https://example.com"')
    })

    test('fixes empty HTML tags (via generic)', () => {
      expect(fix('some <b></b> text', 'ru')).toBe('some  text')
      expect(fix('some <u></u> text', 'ru')).toBe('some  text')
    })

    test('fixes Russian glossary template', () => {
      expect(fix('{% для глоссария в глоссариях %}', 'ru')).toBe('{% for glossary in glossaries %}')
      expect(fix('{{ глоссарий.term }}', 'ru')).toBe('{{ glossary.term }}')
      expect(fix('{{ глоссарий.description }}', 'ru')).toBe('{{ glossary.description }}')
      expect(fix('{% конец для %}', 'ru')).toBe('{% endfor %}')
      expect(fix('{%- конец для %}', 'ru')).toBe('{%- endfor %}')
    })

    test('fixes rearranged data tag patterns', () => {
      expect(fix('variables.product.github %данных {% }', 'ru')).toBe(
        '{% data variables.product.github %}',
      )
    })

    test('fixes translated octicon names', () => {
      expect(
        fix('{% octicon "организация" aria-hidden="true" aria-label="organization" %}', 'ru'),
      ).toBe('{% octicon "organization" aria-hidden="true" aria-label="organization" %}')
    })

    test('fixes иначе → else', () => {
      expect(fix('{% иначе %}', 'ru')).toBe('{% else %}')
      expect(fix('{%- иначе %}', 'ru')).toBe('{%- else %}')
    })

    test('fixes capitalized Mac → mac platform tag (via generic)', () => {
      expect(fix('{% Mac %}', 'ru')).toBe('{% mac %}')
      expect(fix('{%- Mac %}', 'ru')).toBe('{%- mac %}')
    })

    test('fixes Endwindows → endwindows (via generic)', () => {
      expect(fix('{% Endwindows %}', 'ru')).toBe('{% endwindows %}')
      expect(fix('{%- Endwindows %}', 'ru')).toBe('{%- endwindows %}')
    })

    test('fixes capitalized Elsif → elsif (via generic)', () => {
      expect(fix('{% Elsif ghec %}', 'ru')).toBe('{% elsif ghec %}')
    })

    test('fixes capitalized Linux → linux platform tag', () => {
      expect(fix('{% Linux %}', 'ru')).toBe('{% linux %}')
      expect(fix('{%- Linux %}', 'ru')).toBe('{%- linux %}')
    })

    test('fixes джетмозги → jetbrains', () => {
      expect(fix('{% джетмозги %}', 'ru')).toBe('{% jetbrains %}')
      expect(fix('{%- джетмозги %}', 'ru')).toBe('{%- jetbrains %}')
    })

    test('fixes uppercase {% API %} → {% api %} (platform tab)', () => {
      expect(fix('{% API %}', 'ru')).toBe('{% api %}')
      expect(fix('{%- API %}', 'ru')).toBe('{%- api %}')
    })

    test('fixes {% захватить X %} → {% capture X %} (translated capture tag)', () => {
      expect(fix('{% захватить myvar %}', 'ru')).toBe('{% capture myvar %}')
      expect(fix('{%- захватить myvar -%}', 'ru')).toBe('{%- capture myvar -%}')
    })

    test('fixes comma between plan names in ifversion/elsif/if to `or`', () => {
      expect(fix('{% ifversion fpt, ghec %}', 'ru')).toBe('{% ifversion fpt or ghec %}')
      expect(fix('{% elsif fpt, ghec %}', 'ru')).toBe('{% elsif fpt or ghec %}')
      expect(fix('{%- ifversion ghes, ghec %}', 'ru')).toBe('{%- ifversion ghes or ghec %}')
    })

    test('fixAt: enterprise-licensing-language reusable garbled conditional', () => {
      function fixAt(content: string, code: string, relativePath: string) {
        return correctTranslatedContentStrings(content, '', {
          code,
          relativePath,
          skipOrphanStripping: true,
        })
      }
      const broken =
        '{% ifversion enterprise-licensing-language %}license-language%else %}licenses{% license seats{% endif %}'
      const out = fixAt(
        broken,
        'ru',
        'data/reusables/enterprise-licensing/unique-user-licensing-model.md',
      )
      expect(out).toBe(
        '{% ifversion enterprise-licensing-language %}licenses{% else %}licensed seats{% endif %}',
      )
    })

    test('fixes doubled plan name before ifversion (ghes ghes ifversion → ifversion ghes)', () => {
      expect(fix('{% ghes ghes ifversion %}', 'ru')).toBe('{% ifversion ghes %}')
      expect(fix('{%- ghec ghec ifversion %}', 'ru')).toBe('{%- ifversion ghec %}')
      expect(fix('{% ghes ifversion %}', 'ru')).toBe('{% ifversion ghes %}')
      expect(fix('{% ifversion ghes %}', 'ru')).toBe('{% ifversion ghes %}')
    })
  })

  describe('French (fr)', () => {
    test('fixes translated data tags', () => {
      expect(fix('{% données variables.product.github %}', 'fr')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{% données réutilisables.foo %}', 'fr')).toBe('{% data reusables.foo %}')
      expect(fix('{% variables de données.product.github %}', 'fr')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{% données reusables.foo %}', 'fr')).toBe('{% data reusables.foo %}')
      expect(fix('{% de données variables.product.github %}', 'fr')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{% de data variables.product.github %}', 'fr')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{% données.variables.copilot.copilot_chat_short %}', 'fr')).toBe(
        '{% data variables.copilot.copilot_chat_short %}',
      )
      expect(fix('{% données.reusables.foo.bar %}', 'fr')).toBe('{% data reusables.foo.bar %}')
    })

    test('fixes translated else', () => {
      expect(fix('{% autre %}', 'fr')).toBe('{% else %}')
      expect(fix('{%- autre %}', 'fr')).toBe('{%- else %}')
    })

    test('fixes translated raw/endraw', () => {
      expect(fix('{% brut %}', 'fr')).toBe('{% raw %}')
      expect(fix('{%- brut %}', 'fr')).toBe('{%- raw %}')
      expect(fix('{% %brut }', 'fr')).toBe('{% raw %}')
      expect(fix('{% redessiner %}', 'fr')).toBe('{% endraw %}')
      expect(fix('{%- redessiner %}', 'fr')).toBe('{%- endraw %}')
    })

    test('fixes ou → or in ifversion tags', () => {
      expect(fix('{% ifversion fpt ou ghec %}', 'fr')).toBe('{% ifversion fpt or ghec %}')
      expect(fix('{%- elsif fpt ou ghec %}', 'fr')).toBe('{%- elsif fpt or ghec %}')
    })

    test('fixes ou → or in if tags', () => {
      expect(
        fix('{% if query.apiVersion == nil ou "2026-03-10" <= query.apiVersion %}', 'fr'),
      ).toBe('{% if query.apiVersion == nil or "2026-03-10" <= query.apiVersion %}')
    })

    test('fixes et → and in ifversion tags', () => {
      expect(fix('{% ifversion ghes > 3.14 et ghes < 3.20 %}', 'fr')).toBe(
        '{% ifversion ghes > 3.14 and ghes < 3.20 %}',
      )
      expect(fix('{%- ifversion ghes et fpt %}', 'fr')).toBe('{%- ifversion ghes and fpt %}')
    })

    test('fixes French guillemets « » → " in if/ifversion tags', () => {
      expect(
        fix('{% if query.apiVersion == nil ou « 2026-03-10 » <= query.apiVersion %}', 'fr'),
      ).toBe('{% if query.apiVersion == nil or "2026-03-10" <= query.apiVersion %}')
      expect(fix('{% ifversion « ghec » %}', 'fr')).toBe('{% ifversion "ghec" %}')
    })

    test('fixes translated block tags', () => {
      expect(fix('{% remarque %}', 'fr')).toBe('')
      expect(fix('{%- remarque %}', 'fr')).toBe('')
      expect(fix('{%- remarque -%}', 'fr')).toBe('')
      expect(fix('{% avertissement %}', 'fr')).toBe('')
      expect(fix('{%- avertissement %}', 'fr')).toBe('')
      expect(fix('{%- avertissement -%}', 'fr')).toBe('')
      expect(fix('{% conseil %}', 'fr')).toBe('')
      expect(fix('{%- conseil %}', 'fr')).toBe('')
      expect(fix('{%- conseil -%}', 'fr')).toBe('')
    })

    test('removes orphaned endif when no matching ifversion/elsif opener exists', () => {
      const fixWithStrip = (s: string) =>
        correctTranslatedContentStrings(s, '', { code: 'fr', relativePath: 'test.md' })
      expect(fixWithStrip('Some content\n{% endif %}\nMore content')).toBe(
        'Some content\n\nMore content',
      )
      expect(fixWithStrip('Line one\n{%- endif %}\nLine two')).toBe('Line one\n\nLine two')
      expect(fixWithStrip('Text {%- endif -%} more')).toBe('Text  more')
    })

    test('preserves endif when matching ifversion opener is present', () => {
      const input = '{% ifversion ghec %}content{% endif %}'
      expect(fix(input, 'fr')).toBe(input)
    })

    test('preserves endif when elsif opener is present', () => {
      const input = '{% ifversion fpt %}a{% elsif ghec %}b{% endif %}'
      expect(fix(input, 'fr')).toBe(input)
    })

    test('fixes sinon → else', () => {
      expect(fix('{% sinon %}', 'fr')).toBe('{% else %}')
      expect(fix('{%- sinon %}', 'fr')).toBe('{%- else %}')
    })

    test('fixes sinon left behind by tag stripping', () => {
      expect(fix('{% ifversion fpt %}A{% sinon {% product %}%}B{% endif %}', 'fr')).toBe(
        '{% ifversion fpt %}A{% else %}B{% endif %}',
      )
      expect(fix('{% ifversion fpt %}A{%- sinon {% product %}%}B{% endif %}', 'fr')).toBe(
        '{% ifversion fpt %}A{%- else %}B{% endif %}',
      )
      expect(fix('{% ifversion fpt %}A{% sinon {% référentiel %}%}B{% endif %}', 'fr')).toBe(
        '{% ifversion fpt %}A{% else %}B{% endif %}',
      )
    })

    test('fixes note de fin → endnote', () => {
      expect(fix('{% note de fin %}', 'fr')).toBe('')
      expect(fix('{%- note de fin %}', 'fr')).toBe('')
    })

    test('fixes éclipse → eclipse platform tag', () => {
      expect(fix('{% éclipse %}', 'fr')).toBe('{% eclipse %}')
      expect(fix('{%- éclipse %}', 'fr')).toBe('{%- eclipse %}')
    })

    test('fixes données_reutilisables → data reusables', () => {
      expect(fix('{% données_reutilisables.user-settings.ssh %}', 'fr')).toBe(
        '{% data reusables.user-settings.ssh %}',
      )
      expect(fix('{% données_réutilisables.codespaces.foo %}', 'fr')).toBe(
        '{% data reusables.codespaces.foo %}',
      )
    })

    test('fixes composants réutilisables → data reusables', () => {
      expect(fix('{% composants réutilisables.répertoires.barre-latérale-sujets %}', 'fr')).toBe(
        '{% data reusables.répertoires.barre-latérale-sujets %}',
      )
    })

    test('fixes fully-translated données réutilisables propriétés-personnalisées path', () => {
      expect(
        fix('{% données réutilisables propriétés-personnalisées valeurs-requises %}', 'fr'),
      ).toBe('{% data reusables.organizations.custom-properties-required-values %}')
    })

    test('fixes modules réutilisables → data reusables', () => {
      expect(fix('{% modules réutilisables.enterprise_migrations.ready-to-import %}', 'fr')).toBe(
        '{% data reusables.enterprise_migrations.ready-to-import %}',
      )
      expect(fix('{%- modules réutilisables.foo.bar %}', 'fr')).toBe(
        '{%- data reusables.foo.bar %}',
      )
    })

    test('fixes flux de travail variables → data variables', () => {
      expect(fix('{% flux de travail variables.product.prodname_actions %}', 'fr')).toBe(
        '{% data variables.product.prodname_actions %}',
      )
      expect(fix('{%- flux de travail variables.copilot.foo %}', 'fr')).toBe(
        '{%- data variables.copilot.foo %}',
      )
    })

    test('fixes invite → prompt', () => {
      expect(fix('{% invite %}', 'fr')).toBe('{% prompt %}')
      expect(fix('{%- invite %}', 'fr')).toBe('{%- prompt %}')
      expect(fix('{% invite -%}', 'fr')).toBe('{% prompt -%}')
    })

    test('fixes collaborateurs invités ifversion → ifversion guest-collaborators', () => {
      expect(fix('{% collaborateurs invités ifversion %}', 'fr')).toBe(
        '{% ifversion guest-collaborators %}',
      )
      expect(fix('{%- collaborateurs invités ifversion %}', 'fr')).toBe(
        '{%- ifversion guest-collaborators %}',
      )
    })
  })

  describe('Korean (ko)', () => {
    test('fixes translated warning keyword', () => {
      expect(fix('{% 경고 %}', 'ko')).toBe('')
      expect(fix('{% warning %}', 'ko')).toBe('')
    })

    test('fixes AUTOTITLE with Korean suffix', () => {
      expect(fix('[AUTOTITLE"을 참조하세요]', 'ko')).toBe('[AUTOTITLE]')
    })

    test('fixes datda → data typo', () => {
      expect(fix('{% datda variables.product.github %}', 'ko')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{%- datda variables.copilot.foo %}', 'ko')).toBe(
        '{%- data variables.copilot.foo %}',
      )
    })

    test('fixes data를 Korean-particle corruption', () => {
      expect(
        fix('{% data를 탐색하고 수락하기 variables.copilot.next_edit_suggestions %}', 'ko'),
      ).toBe('{% data variables.copilot.next_edit_suggestions %}')
      expect(
        fix('{%- data를 탐색하고 수락하기 variables.copilot.next_edit_suggestions -%}', 'ko'),
      ).toBe('{%- data variables.copilot.next_edit_suggestions -%}')
    })

    test('fixes translated data tags', () => {
      expect(fix('{% 데이터 variables.product.github %}', 'ko')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{% 데이터 reusables.foo %}', 'ko')).toBe('{% data reusables.foo %}')
      expect(fix('{% 데이터 변수.product.github %}', 'ko')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{% 데이터 변숫값.product.github %}', 'ko')).toBe(
        '{% data variables.product.github %}',
      )
    })

    test('fixes extra percent before data (via generic)', () => {
      expect(fix('{% % data variables.product.github %}', 'ko')).toBe(
        '{% data variables.product.github %}',
      )
    })

    test('fixes translated flag names in ifversion tags', () => {
      expect(fix('{% ifversion 명령 팔레트 %}', 'ko')).toBe('{% ifversion command-palette %}')
      expect(fix('{%- ifversion 명령 팔레트 %}', 'ko')).toBe('{%- ifversion command-palette %}')
      expect(fix('{% ifversion 하위 문제 %}', 'ko')).toBe('{% ifversion sub-issues %}')
      expect(fix('{%- ifversion 하위 문제 %}', 'ko')).toBe('{%- ifversion sub-issues %}')
      expect(fix('{% ifversion 리포지토리-규칙 관리 %}', 'ko')).toBe(
        '{% ifversion repo-rules-management %}',
      )
      expect(fix('{%- ifversion 리포지토리-규칙 관리 %}', 'ko')).toBe(
        '{%- ifversion repo-rules-management %}',
      )
      expect(fix('{% ifversion 업데이트 알림 설정-22 %}', 'ko')).toBe(
        '{% ifversion update-notification-settings-22 %}',
      )
      expect(fix('{%- ifversion 업데이트 알림 설정-22 %}', 'ko')).toBe(
        '{%- ifversion update-notification-settings-22 %}',
      )
      expect(fix('{% ifversion command-palette %}', 'ko')).toBe('{% ifversion command-palette %}')
      expect(fix('{% ifversion sub-issues %}', 'ko')).toBe('{% ifversion sub-issues %}')
      expect(fix('{% ifversion repo-rules-management %}', 'ko')).toBe(
        '{% ifversion repo-rules-management %}',
      )
      expect(fix('{% ifversion update-notification-settings-22 %}', 'ko')).toBe(
        '{% ifversion update-notification-settings-22 %}',
      )
    })

    test('fixes dada → data (via generic)', () => {
      expect(fix('{% dada variables.product.github %}', 'ko')).toBe(
        '{% data variables.product.github %}',
      )
    })

    test('fixes translated keywords', () => {
      expect(fix('{% 기타 %}', 'ko')).toBe('{% else %}')
      expect(fix('{%- 기타 %}', 'ko')).toBe('{%- else %}')
      expect(fix('{% 참고 %}', 'ko')).toBe('')
      expect(fix('{%- 참고 %}', 'ko')).toBe('')
      expect(fix('{% 원시 %}', 'ko')).toBe('{% raw %}')
      expect(fix('{%- 원시 %}', 'ko')).toBe('{%- raw %}')
    })

    test('fixes 또는 → or in ifversion tags', () => {
      expect(fix('{% ifversion fpt 또는 ghec %}', 'ko')).toBe('{% ifversion fpt or ghec %}')
    })

    test('fixes Korean glossary template', () => {
      expect(fix('{{ 용어집.term }}', 'ko')).toBe('{{ glossary.term }}')
    })

    test('fixes 그렇지 않으면 → else', () => {
      expect(fix('{% 그렇지 않으면 %}', 'ko')).toBe('{% else %}')
      expect(fix('{%- 그렇지 않으면 %}', 'ko')).toBe('{%- else %}')
    })

    test('fixes 자료 → data in variables/reusables tags', () => {
      expect(fix('{% 자료 변수.product.prodname_vs %}', 'ko')).toBe(
        '{% data variables.product.prodname_vs %}',
      )
      expect(fix('{%- 자료 재사용 가능.enterprise.save %}', 'ko')).toBe(
        '{%- data reusables.enterprise.save %}',
      )
      expect(fix('{% data variables.product.prodname_vs %}', 'ko')).toBe(
        '{% data variables.product.prodname_vs %}',
      )
    })

    test('fixes 옥티콘 → octicon', () => {
      expect(fix('{% 옥티콘 "check" aria-label="Supported" %}', 'ko')).toBe(
        '{% octicon "check" aria-label="Supported" %}',
      )
      expect(fix('{%- 옥티콘 "check" aria-label="Supported" %}', 'ko')).toBe(
        '{%- octicon "check" aria-label="Supported" %}',
      )
    })

    test('fixes 데이터 재사용 → data reusables', () => {
      expect(fix('{% 데이터 재사용.profile.access_org %}', 'ko')).toBe(
        '{% data reusables.profile.access_org %}',
      )
    })

    test('fixes 데이터 재사용 가능항목 (missing internal space) → data reusables', () => {
      expect(fix('{% 데이터 재사용 가능항목.webhooks.commit_comment_short_desc %}', 'ko')).toBe(
        '{% data reusables.webhooks.commit_comment_short_desc %}',
      )
    })

    test('fixes datavariable → data variables (via generic)', () => {
      expect(fix('{% datavariable.product.github %}', 'ko')).toBe(
        '{% data variables.product.github %}',
      )
    })

    test('fixes 행 머리글 → rowheaders', () => {
      expect(fix('{% 행 머리글 %}', 'ko')).toBe('{% rowheaders %}')
      expect(fix('{%- 행 머리글 %}', 'ko')).toBe('{%- rowheaders %}')
    })

    test('fixes 윈도우즈 → windows', () => {
      expect(fix('{% 윈도우즈 %}', 'ko')).toBe('{% windows %}')
      expect(fix('{%- 윈도우즈 %}', 'ko')).toBe('{%- windows %}')
    })

    test('fixes 엔드맥 → endmac', () => {
      expect(fix('{% 엔드맥 %}', 'ko')).toBe('{% endmac %}')
      expect(fix('{%- 엔드맥 %}', 'ko')).toBe('{%- endmac %}')
    })

    test('fixes 주석 끝 → endnote', () => {
      expect(fix('{% 주석 끝 %}', 'ko')).toBe('')
      expect(fix('{%- 주석 끝 %}', 'ko')).toBe('')
    })

    test('fixes capitalized Variables → data variables', () => {
      expect(fix('{% data Variables.product.github %}', 'ko')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{%- data Variables.product.github %}', 'ko')).toBe(
        '{%- data variables.product.github %}',
      )
    })

    test('fixes {% 캡처 X %} → {% capture X %} (translated capture tag)', () => {
      expect(fix('{% 캡처 myvar %}', 'ko')).toBe('{% capture myvar %}')
      expect(fix('{%- 캡처 myvar -%}', 'ko')).toBe('{%- capture myvar -%}')
    })
  })

  describe('German (de)', () => {
    test('fixes translated data tags', () => {
      expect(fix('{% Daten variables.product.github %}', 'de')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{% daten variables.product.github %}', 'de')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{% Daten reusables.foo %}', 'de')).toBe('{% data reusables.foo %}')
      expect(fix('{%- Daten reusables.foo %}', 'de')).toBe('{%- data reusables.foo %}')
      expect(fix('{% Datenseite variables.product.prodname_github_app %}', 'de')).toBe(
        '{% data variables.product.prodname_github_app %}',
      )
      expect(fix('{%- Datenseite variables.product.foo %}', 'de')).toBe(
        '{%- data variables.product.foo %}',
      )
    })

    test('fixes hyphenated data tags without space', () => {
      expect(fix('{%-Daten variables.product.github %}', 'de')).toBe(
        '{%- data variables.product.github %}',
      )
      expect(fix('{%-Daten-variables.product.github %}', 'de')).toBe(
        '{%- data variables.product.github %}',
      )
    })

    test('fixes oder → or in ifversion tags', () => {
      expect(fix('{%- ifversion fpt oder ghec %}', 'de')).toBe('{%- ifversion fpt or ghec %}')
      expect(fix('{% ifversion fpt oder ghec %}', 'de')).toBe('{% ifversion fpt or ghec %}')
    })

    test('fixes translated immutable-releases flag name', () => {
      expect(fix('{% ifversion unveränderliche Versionen %}', 'de')).toBe(
        '{% ifversion immutable-releases %}',
      )
      expect(fix('{%- ifversion unveränderliche Versionen %}', 'de')).toBe(
        '{%- ifversion immutable-releases %}',
      )
      expect(fix('{% ifversion immutable-releases %}', 'de')).toBe(
        '{% ifversion immutable-releases %}',
      )
    })

    test('fixes translated block tags', () => {
      expect(fix('{% Hinweis %}', 'de')).toBe('')
      expect(fix('{%- Hinweis %}', 'de')).toBe('')
      expect(fix('{%- Hinweis -%}', 'de')).toBe('')
      expect(fix('{% Warnung %}', 'de')).toBe('')
      expect(fix('{%- Warnung %}', 'de')).toBe('')
      expect(fix('{%- Warnung -%}', 'de')).toBe('')
      expect(fix('{% Tipp %}', 'de')).toBe('')
      expect(fix('{%- Tipp %}', 'de')).toBe('')
      expect(fix('{%- Tipp -%}', 'de')).toBe('')
    })

    test('fixes capitalized Codespaces platform tag', () => {
      expect(fix('{% Codespaces %}', 'de')).toBe('{% codespaces %}')
      expect(fix('{%- Codespaces %}', 'de')).toBe('{%- codespaces %}')
    })

    test('fixes translated prompt/endprompt keywords', () => {
      expect(fix('{% Aufforderung %}', 'de')).toBe('{% prompt %}')
      expect(fix('{%- Aufforderung %}', 'de')).toBe('{%- prompt %}')
      expect(fix('{% Endprompt %}', 'de')).toBe('{% endprompt %}')
      expect(fix('{%- Endprompt %}', 'de')).toBe('{%- endprompt %}')
    })

    test('fixes `{%-DatenXxx variables` no-space compound German "Daten" tags', () => {
      expect(fix('{%-Datenpaket variables.product.github %}', 'de')).toBe(
        '{%- data variables.product.github %}',
      )
      expect(fix('{%-Dateneinstellungen reusables.foo.bar %}', 'de')).toBe(
        '{%- data reusables.foo.bar %}',
      )
    })

    test('fixes für → for in for-loops', () => {
      expect(fix('{%- für version in tables.copilot.ides -%}', 'de')).toBe(
        '{%- for version in tables.copilot.ides -%}',
      )
      expect(fix('{% für entry in list %}', 'de')).toBe('{% for entry in list %}')
    })

    test('fixes wiederverwendbare reusables path', () => {
      expect(fix('{% data wiederverwendbare.audit_log.reference %}', 'de')).toBe(
        '{% data reusables.audit_log.reference %}',
      )
      expect(fix('{% Daten wiederverwendbare.audit_log.reference %}', 'de')).toBe(
        '{% data reusables.audit_log.reference %}',
      )
      expect(fix('{%- Daten wiederverwendbare.audit_log.reference %}', 'de')).toBe(
        '{%- data reusables.audit_log.reference %}',
      )
      expect(
        fix('{% Data wiederverwendbare.audit_log.referenz-nach-kategorie-gruppiert %}', 'de'),
      ).toBe('{% data reusables.audit_log.referenz-nach-kategorie-gruppiert %}')
    })
    test('fixes wiederverwendbar (without trailing e) reusables path', () => {
      expect(fix('{% Daten wiederverwendbar.user-settings.access_settings %}', 'de')).toBe(
        '{% data reusables.user-settings.access_settings %}',
      )
    })

    test('fixes ansonsten → else', () => {
      expect(fix('{% ansonsten %}', 'de')).toBe('{% else %}')
      expect(fix('{%- ansonsten %}', 'de')).toBe('{%- else %}')
    })

    test('fixes andernfalls and sonst → else', () => {
      expect(fix('{% andernfalls %}', 'de')).toBe('{% else %}')
      expect(fix('{%- andernfalls %}', 'de')).toBe('{%- else %}')
      expect(fix('{% sonst %}', 'de')).toBe('{% else %}')
      expect(fix('{%- sonst %}', 'de')).toBe('{%- else %}')
    })

    test('fixes andernfalls/sonst ifversion → elsif', () => {
      expect(fix('{% andernfalls ifversion ghes %}', 'de')).toBe('{% elsif ghes %}')
      expect(fix('{% sonst ifversion ghes %}', 'de')).toBe('{% elsif ghes %}')
    })

    test('fixes Datenvariablen → data variables', () => {
      expect(fix('{% Datenvariablen.product.github %}', 'de')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{%- Datenvariablen.release-phases.public_preview %}', 'de')).toBe(
        '{%- data variables.release-phases.public_preview %}',
      )
    })

    test('fixes daten wiederverwendbars → data reusables', () => {
      expect(fix('{% daten wiederverwendbars.enterprise-accounts.ai-controls-tab %}', 'de')).toBe(
        '{% data reusables.enterprise-accounts.ai-controls-tab %}',
      )
    })

    test('fixes Zeilenkopfzeilen → rowheaders', () => {
      expect(fix('{% Zeilenkopfzeilen %}', 'de')).toBe('{% rowheaders %}')
      expect(fix('{%- Zeilenkopfzeilen %}', 'de')).toBe('{%- rowheaders %}')
    })

    test('fixes Rohdaten → raw', () => {
      expect(fix('{% Rohdaten %}', 'de')).toBe('{% raw %}')
      expect(fix('{%- Rohdaten %}', 'de')).toBe('{%- raw %}')
      expect(fix('{%- Rohdaten -%}', 'de')).toBe('{%- raw -%}')
    })

    test('fixes okticon → octicon (via generic)', () => {
      expect(fix('{% okticon "pencil" %}', 'de')).toBe('{% octicon "pencil" %}')
    })

    test('fixes Endnotiz → endnote', () => {
      expect(fix('{% Endnotiz %}', 'de')).toBe('')
      expect(fix('{%- Endnotiz %}', 'de')).toBe('')
    })

    test('fixes endifen → endif (via generic)', () => {
      expect(fix('{% endifen %}', 'de')).toBe('{% endif %}')
      expect(fix('{%- endifen %}', 'de')).toBe('{%- endif %}')
    })

    test('fixes Dateninstanz → data', () => {
      expect(fix('{% Dateninstanz variables.product.github %}', 'de')).toBe(
        '{% data variables.product.github %}',
      )
    })

    test('fixes ifversion-Sicherheitskonfigurationen', () => {
      expect(fix('{% ifversion-Sicherheitskonfigurationen %}', 'de')).toBe(
        '{% ifversion security-configurations %}',
      )
    })

    test('fixes ifversion-Unterprobleme', () => {
      expect(fix('{% ifversion-Unterprobleme %}', 'de')).toBe('{% ifversion sub-issues %}')
    })

    test('fixes ifversion-Sicherheitskampagnen', () => {
      expect(fix('{% ifversion-Sicherheitskampagnen %}', 'de')).toBe(
        '{% ifversion security-campaigns %}',
      )
    })

    test('fixes capitalized Windows → windows platform tag', () => {
      expect(fix('{% Windows %}', 'de')).toBe('{% windows %}')
      expect(fix('{%- Windows %}', 'de')).toBe('{%- windows %}')
    })

    test('fixes capitalized Linux → linux platform tag', () => {
      expect(fix('{% Linux %}', 'de')).toBe('{% linux %}')
      expect(fix('{%- Linux %}', 'de')).toBe('{%- linux %}')
    })

    test('fixes capitalized Eclipse → eclipse platform tag', () => {
      expect(fix('{% Eclipse %}', 'de')).toBe('{% eclipse %}')
      expect(fix('{%- Eclipse %}', 'de')).toBe('{%- eclipse %}')
    })

    test('fixes unformatierte → raw', () => {
      expect(fix('{% unformatierte %}', 'de')).toBe('{% raw %}')
    })

    test('fixes Daten variables → data variables', () => {
      expect(fix('{% Daten variables.product.github %}', 'de')).toBe(
        '{% data variables.product.github %}',
      )
    })

    test('fixes daten wiederverwendbar/wiederverwendbare → data reusables', () => {
      expect(fix('{% daten wiederverwendbar.foo.bar %}', 'de')).toBe('{% data reusables.foo.bar %}')
      expect(fix('{% daten wiederverwendbare.foo.bar %}', 'de')).toBe(
        '{% data reusables.foo.bar %}',
      )
    })

    test('fixes Endifen and Endif → endif (via generic)', () => {
      expect(fix('{% Endifen %}', 'de')).toBe('{% endif %}')
      expect(fix('{% Endif %}', 'de')).toBe('{% endif %}')
    })

    test('fixes ifversion-repo-policy-rules (via generic)', () => {
      expect(fix('{% ifversion-repo-policy-rules %}', 'de')).toBe(
        '{% ifversion repo-policy-rules %}',
      )
    })

    test('fixes ifversion-enterprise-installed-apps (via generic)', () => {
      expect(fix('{% ifversion-enterprise-installed-apps %}', 'de')).toBe(
        '{% ifversion enterprise-installed-apps %}',
      )
    })

    test('fixes data-variables (hyphen instead of space)', () => {
      expect(fix('{% data-variables.product.github %}', 'de')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{%- data-variables.product.github %}', 'de')).toBe(
        '{%- data variables.product.github %}',
      )
    })

    test('fixes Datenworkflow variables → data variables', () => {
      expect(fix('{%- Datenworkflow variables.product.prodname_actions %}', 'de')).toBe(
        '{%- data variables.product.prodname_actions %}',
      )
      expect(fix('{% Datenworkflow variables.product.prodname_actions %}', 'de')).toBe(
        '{% data variables.product.prodname_actions %}',
      )
    })

    test('fixes ifec → ifversion', () => {
      expect(fix('{% ifec ghec %}', 'de')).toBe('{% ifversion ghec %}')
      expect(fix('{%- ifec ghec %}', 'de')).toBe('{%- ifversion ghec %}')
    })

    test('fixes andere → else', () => {
      expect(fix('{% andere %}', 'de')).toBe('{% else %}')
      expect(fix('{%- andere %}', 'de')).toBe('{%- else %}')
    })

    test('fixes Datenauflistung → data', () => {
      expect(fix('{% Datenauflistung variables.product.github %}', 'de')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{%- Datenauflistung variables.product.github %}', 'de')).toBe(
        '{%- data variables.product.github %}',
      )
    })

    test('[per-file] hardware-considerations-all-platforms: ifversion ghes opener stripped', () => {
      function fixAt(content: string, code: string, relativePath: string) {
        return correctTranslatedContentStrings(content, '', {
          code,
          relativePath,
          skipOrphanStripping: true,
        })
      }
      const path = 'data/reusables/enterprise_installation/hardware-considerations-all-platforms.md'
      const broken =
        'werden 200 GB auf dem Stammdateisystem verfügbar sein. Die verbleibenden 200GB{% else %}100GB sind auf dem Stammdateisystem verfügbar.'
      const fixed =
        'werden {% ifversion ghes %}200 GB auf dem Stammdateisystem verfügbar sein. Die verbleibenden 200GB{% else %}100GB sind auf dem Stammdateisystem verfügbar.'
      expect(fixAt(broken, 'de', path)).toBe(fixed)
      expect(fixAt(fixed, 'de', path)).toBe(fixed)
    })
  })

  describe('Generic fixes (all languages)', () => {
    test('fixes reordered ifversion/endif/else back to ifversion/else/endif', () => {
      expect(
        fix('{% ifversion org-custom-role-with-repo-permissions %}A{% endif %}B{% else %}C', 'pt'),
      ).toBe('{% ifversion org-custom-role-with-repo-permissions %}A{% else %}B{% endif %}C')
      expect(fix('{% ifversion ghec %}A{% else %}B{% endif %}', 'pt')).toBe(
        '{% ifversion ghec %}A{% else %}B{% endif %}',
      )
    })

    test('fixes stray % before closing }} in an output tag', () => {
      expect(fix('{{ allVersions[currentVersion].currentRelease %}}', 'ko')).toBe(
        '{{ allVersions[currentVersion].currentRelease }}',
      )
      expect(fix('{{ foo.bar %}}', 'de')).toBe('{{ foo.bar }}')
      expect(fix('{{ allVersions[currentVersion].currentRelease }}', 'ko')).toBe(
        '{{ allVersions[currentVersion].currentRelease }}',
      )
      expect(fix('{% ifversion ghes %}A{% endif %}', 'ko')).toBe('{% ifversion ghes %}A{% endif %}')
      expect(fix('{{ "100%" }}', 'ko')).toBe('{{ "100%" }}')
      expect(fix('{{ rate | append: "%" }}', 'ko')).toBe('{{ rate | append: "%" }}')
    })

    test('strips LLM sentinel markers and preserves word boundaries', () => {
      expect(fix('Hello<|endoftext|>World', 'es')).toBe('Hello World')
      expect(fix('Hello <|endoftext|> World', 'es')).toBe('Hello World')
      expect(fix('end of sentence.<|endoftext|>Start', 'es')).toBe('end of sentence. Start')
    })

    test('fixes capitalized Data Liquid keyword', () => {
      expect(fix('{% Data variables.product.github %}', 'es')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{% Data reusables.foo %}', 'es')).toBe('{% data reusables.foo %}')
      expect(fix('{% Data ifversion ghec %}', 'es')).toBe('{% data ifversion ghec %}')
      expect(fix('{%- Data variables.product.github %}', 'es')).toBe(
        '{%- data variables.product.github %}',
      )
    })

    test('fixes missing space between {% and data keyword', () => {
      expect(fix('{%data variables.product.github %}', 'ja')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{%data reusables.foo.bar %}', 'pt')).toBe('{% data reusables.foo.bar %}')
      expect(fix('{%-data variables.product.github %}', 'de')).toBe(
        '{%- data variables.product.github %}',
      )
      expect(fix('{% data variables.product.github %}', 'zh')).toBe(
        '{% data variables.product.github %}',
      )
    })

    test('fixes leading dot in {% data paths', () => {
      expect(fix('{% data .variables.product.prodname_ghe_server %}', 'ja')).toBe(
        '{% data variables.product.prodname_ghe_server %}',
      )
      expect(fix('{%- data .variables.product.github %}', 'pt')).toBe(
        '{%- data variables.product.github %}',
      )
      expect(fix('{% data .reusables.foo.bar %}', 'zh')).toBe('{% data reusables.foo.bar %}')
    })

    test('fixes stray space after a dot inside {% data variables/reusables paths', () => {
      expect(fix('{% data variables.product. prodname_pages %}', 'de')).toBe(
        '{% data variables.product.prodname_pages %}',
      )
      expect(fix('{% data variables. product.prodname_pro %}', 'ja')).toBe(
        '{% data variables.product.prodname_pro %}',
      )
      expect(fix('{% data variables.copilot. copilot_chat_short %}', 'ru')).toBe(
        '{% data variables.copilot.copilot_chat_short %}',
      )
      expect(fix('{%- data reusables.foo. bar -%}', 'de')).toBe('{%- data reusables.foo.bar -%}')
      expect(fix('{% data variables.product.prodname_pages %}', 'de')).toBe(
        '{% data variables.product.prodname_pages %}',
      )
    })

    test('fixes singular variable / reusable in {% data paths', () => {
      expect(fix('{% data variable.product.prodname_container_registry %}', 'zh')).toBe(
        '{% data variables.product.prodname_container_registry %}',
      )
      expect(fix('{%- data variable.product.github %}', 'es')).toBe(
        '{%- data variables.product.github %}',
      )
      expect(fix('{% data reusable.foo.bar %}', 'fr')).toBe('{% data reusables.foo.bar %}')
    })

    test('fixes capitalized platform tags across all languages', () => {
      expect(fix('{% Windows %}', 'zh')).toBe('{% windows %}')
      expect(fix('{% Eclipse %}', 'zh')).toBe('{% eclipse %}')
      expect(fix('{% Linux %}', 'zh')).toBe('{% linux %}')
      expect(fix('{% Mac %}', 'zh')).toBe('{% mac %}')
      expect(fix('{%- Mac %}', 'zh')).toBe('{%- mac %}')
    })

    test('fixes capitalized Liquid keywords across all languages', () => {
      expect(fix('{% Endwindows %}', 'es')).toBe('{% endwindows %}')
      expect(fix('{%- Endwindows %}', 'ja')).toBe('{%- endwindows %}')
      expect(fix('{% Elsif ghec %}', 'pt')).toBe('{% elsif ghec %}')
      expect(fix('{% Endif %}', 'es')).toBe('{% endif %}')
      expect(fix('{%- Endif %}', 'ja')).toBe('{%- endif %}')
      expect(fix('{%- Endif -%}', 'pt')).toBe('{%- endif -%}')
    })

    test('fixes garbled endif variants across all languages', () => {
      expect(fix('{% endifen %}', 'es')).toBe('{% endif %}')
      expect(fix('{%- endifen %}', 'ja')).toBe('{%- endif %}')
      expect(fix('{% Endifen %}', 'pt')).toBe('{% endif %}')
      expect(fix('{%- Endifen %}', 'zh')).toBe('{%- endif %}')
      expect(fix('{% endif _%}', 'fr')).toBe('{% endif %}')
    })

    test('fixes okticon → octicon across all languages', () => {
      expect(fix('{% okticon "pencil" %}', 'es')).toBe('{% octicon "pencil" %}')
    })

    test('fixes dada → data across all languages', () => {
      expect(fix('{% dada variables.product.github %}', 'es')).toBe(
        '{% data variables.product.github %}',
      )
    })

    test('fixes extra percent before data across all languages', () => {
      expect(fix('{% % data variables.product.github %}', 'es')).toBe(
        '{% data variables.product.github %}',
      )
    })

    test('fixes double-quote corruption in href across all languages', () => {
      expect(fix('href=""https://example.com"', 'es')).toBe('href="https://example.com"')
    })

    test('fixes empty HTML tags across all languages', () => {
      expect(fix('some <b></b> text', 'es')).toBe('some  text')
      expect(fix('some <u></u> text', 'es')).toBe('some  text')
    })

    test('fixes ifversion-FEATURE hyphen-instead-of-space across all languages', () => {
      expect(fix('{% ifversion-repo-policy-rules %}', 'es')).toBe(
        '{% ifversion repo-policy-rules %}',
      )
      expect(fix('{%- ifversion-enterprise-installed-apps %}', 'ja')).toBe(
        '{%- ifversion enterprise-installed-apps %}',
      )
      expect(fix('{% ifversion-some-new-feature %}', 'pt')).toBe('{% ifversion some-new-feature %}')
    })

    test('fixes datavariable (singular) → data variables', () => {
      expect(fix('{% datavariable.product.github %}', 'es')).toBe(
        '{% data variables.product.github %}',
      )
    })

    test('fixes AUTOTITLE corruption patterns', () => {
      expect(fix('["AUTOTITLE](/path)', 'es')).toBe('"[AUTOTITLE](/path)')
      expect(fix('[ AUTOTITLE](/path)', 'es')).toBe('[AUTOTITLE](/path)')
      expect(fix('[ "AUTOTITLE](/path)', 'es')).toBe('[AUTOTITLE](/path)')
      expect(fix('[AUTOTITLE] (/path)', 'es')).toBe('[AUTOTITLE](/path)')
      expect(fix('[AUTOTITLE](/path)', 'es')).toBe('[AUTOTITLE](/path)')
    })

    test('fixes double-brace Liquid tag corruptions', () => {
      expect(fix('{{% octicon "gear" %}', 'es')).toBe('{% octicon "gear" %}')
      expect(fix('{{% endif %}}', 'es')).toBe('{% endif %}')
      expect(fix('{{% endif %}', 'es')).toBe('{% endif %}')
      expect(fix('{{%endif %}', 'es')).toBe('{% endif %}')
      expect(fix('{{% data variables.product.github %}', 'es')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{{% data reusables.foo %}', 'es')).toBe('{% data reusables.foo %}')
      expect(fix('{{% ifversion ghec %}', 'es')).toBe('{% ifversion ghec %}')
      expect(fix('{{% else %}}', 'es')).toBe('{% else %}')
      expect(fix('{{% elsif ghes %}', 'es')).toBe('{% elsif ghes %}')
      expect(fix('{{% vscode %}}', 'es')).toBe('{% vscode %}')
      expect(fix('{{% endvscode %}}', 'es')).toBe('{% endvscode %}')
      expect(fix('{{% endvisualstudio %}}', 'es')).toBe('{% endvisualstudio %}')
    })

    test('fixes duplicated tag openers', () => {
      expect(fix('{% {% data variables.product.github %}', 'es')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{%{% data variables.product.github %}', 'es')).toBe(
        '{% data variables.product.github %}',
      )
    })

    test('fixes multiple-percent corruptions', () => {
      expect(fix('{%% data variables.product.github %}', 'es')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{%%% data variables.product.github %}', 'es')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{% data variables.product.github %%}', 'es')).toBe(
        '{% data variables.product.github %}',
      )
    })

    test('fixes stray percent before tag open', () => {
      expect(fix('%{% data variables.product.github %}', 'es')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('%{% ifversion ghec %}', 'es')).toBe('{% ifversion ghec %}')
    })

    test('fixes corrupted endif delimiter', () => {
      expect(fix('{ endif %}%', 'es')).toBe('{% endif %}')
    })

    test('fixes empty tag as else', () => {
      expect(fix('{%}test', 'es')).toBe('{% else %}test')
    })

    test('fixes empty tag with space as endif', () => {
      expect(fix('{% }', 'es')).toBe('{% endif %}')
      expect(fix('{%  }', 'es')).toBe('{% endif %}')
    })

    test('fixes missing percent after brace', () => {
      expect(fix('{else %}', 'es')).toBe('{% else %}')
      expect(fix('{endif %}', 'es')).toBe('{% endif %}')
    })

    test('fixes missing space after {%', () => {
      expect(fix('{%else %}', 'es')).toBe('{% else %}')
    })

    test('fixes bold markup injected in tag', () => {
      expect(fix('%**}', 'es')).toBe('%}**')
      expect(fix('{%**text**{% endif %}', 'es')).toBe('{% else %}**text**{% endif %}')
    })

    test('fixes double-brace with missing data', () => {
      expect(fix('{{% variables.product.github %}', 'es')).toBe(
        '{% data variables.product.github %}',
      )
    })

    test('fixes extra closing brace', () => {
      expect(fix('{% data variables.product.github %}}', 'es')).toBe(
        '{% data variables.product.github %}',
      )
    })

    test('fixes common Latin-script typos', () => {
      expect(fix('{% variables.product.github %}', 'es')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{% datavariables.product.github %}', 'es')).toBe(
        '{% data variables.product.github %}',
      )
    })

    test('fixes empty tag corruptions with Portuguese remnants', () => {
      expect(fix('{% %} de dados reusables.foo %}', 'pt')).toBe('{% data reusables.foo %}')
      expect(fix('{% %} de dados variables.product.github %}', 'pt')).toBe(
        '{% data variables.product.github %}',
      )
    })

    test('fixes {% %} as endraw when following raw', () => {
      expect(fix('{% raw %}some content{% %}', 'es')).toBe('{% raw %}some content{% endraw %}')
    })

    test('fixes {% %} as else between ifversion and endif', () => {
      expect(fix('{% ifversion ghec %}A{% %}B{% endif %}', 'es')).toBe(
        '{% ifversion ghec %}A{% else %}B{% endif %}',
      )
    })

    test('fixes remaining {% %} as endif', () => {
      expect(fix('{% %}', 'es')).toBe('{% endif %}')
    })

    test('fixes spaces inside Liquid tag delimiters', () => {
      expect(fix('{ % endif % }', 'es')).toBe('{% endif %}')
      expect(fix('{ % data variables.product.github % }', 'es')).toBe(
        '{% data variables.product.github %}',
      )
    })

    test('strips stray {% before non-ASCII text', () => {
      expect(fix('{% Привет мир', 'ru')).toBe('Привет мир')
      expect(fix('{% 你好世界', 'zh')).toBe('你好世界')
      expect(fix('{% こんにちは', 'ja')).toBe('こんにちは')
    })

    test('strips stray {% . pattern', () => {
      expect(fix('{% . product.github %}', 'es')).toBe('product.github %}')
    })

    test('fixes unclosed data tags with translated text', () => {
      expect(fix('{% data variables.product.github %las herramientas}', 'es')).toBe(
        '{% data variables.product.github %}las herramientas}',
      )
    })

    test('fixes unclosed data tags with non-ASCII following', () => {
      expect(fix('{% data variables.product.github Привет', 'ru')).toBe(
        '{% data variables.product.github %} Привет',
      )
    })

    test('fixes missing endprompt on the JS-numCats line (all translation languages)', () => {
      const input =
        "* {% prompt %}How do I write `The ${'cat is' : 'cats are'} hungry.`?{% endprompt %}\n" +
        "* {% prompt %}In JS I'd write: `The ${'cat is' : 'cats are'} hungry.`. ¿How in NEW-LANGUAGE?\n" +
        '* {% prompt %}Next question?{% endprompt %}'
      const output =
        "* {% prompt %}How do I write `The ${'cat is' : 'cats are'} hungry.`?{% endprompt %}\n" +
        "* {% prompt %}In JS I'd write: `The ${'cat is' : 'cats are'} hungry.`. ¿How in NEW-LANGUAGE?{% endprompt %}\n" +
        '* {% prompt %}Next question?{% endprompt %}'
      expect(fix(input, 'es')).toBe(output)
      expect(fix(input, 'pt')).toBe(output)
      expect(fix(input, 'zh')).toBe(output)
      expect(fix(input, 'de')).toBe(output)
      expect(fix(input, 'fr')).toBe(output)
    })

    test('recovers linebreaks from English', () => {
      const en = '{% endif %}\nSome text'
      const translated = '{% endif %} Some text'
      expect(fix(translated, 'es', en)).toBe('{% endif %}\nSome text')
    })

    test('does not change linebreaks when English has same pattern', () => {
      const en = '{% endif %} Some text'
      const translated = '{% endif %} Some text'
      expect(fix(translated, 'es', en)).toBe('{% endif %} Some text')
    })

    test('recovers linebreaks for endif-pipe table patterns', () => {
      const en = '{% endif %}\n| Column |'
      const translated = '{% endif %} | Column |'
      expect(fix(translated, 'es', en)).toBe('{% endif %}\n| Column |')
    })

    test('does not inject linebreak after data tag that is mid-heading', () => {
      const en = '#### Using {% data variables.copilot.subagents_short %}\n\nSome paragraph.'
      const translated =
        '#### {% data variables.copilot.subagents_short %} の使用\n\nSome paragraph.'
      expect(fix(translated, 'ja', en)).toBe(translated)
    })

    test('fixes collapsed Markdown table rows', () => {
      expect(fix('Cell1 | | Cell2', 'es')).toBe('Cell1 |\n| Cell2')
    })

    test('keeps empty table cells that the English source also has', () => {
      const english = '| `displayName` | `string` | | Human-readable name |'
      const translated = '| `displayName` | `string` | | 名前 |'
      expect(fix(translated, 'ja', english)).toBe(translated)
    })

    test('fixes collapsed rows on a page that also has empty table cells', () => {
      const english = [
        '| `displayName` | `string` | | Human-readable name |',
        '| `name` | `string` | Yes | Unique name |',
        '',
        '| Agent | Config |',
        '| Subagent | Runtime |',
      ].join('\n')
      const translated = [
        '| `displayName` | `string` | | 名前 |',
        '| `name` | `string` | Yes | 一意 | | `tools` | `string[]` | No | ツール |',
        '',
        '| エージェント | 構成 | | サブエージェント | ランタイム |',
      ].join('\n')
      expect(fix(translated, 'ja', english)).toBe(
        [
          '| `displayName` | `string` | | 名前 |',
          '| `name` | `string` | Yes | 一意 |',
          '| `tools` | `string[]` | No | ツール |',
          '',
          '| エージェント | 構成 |',
          '| サブエージェント | ランタイム |',
        ].join('\n'),
      )
    })

    test('fixes final catch-all double-brace patterns', () => {
      expect(fix('{{% data variables.product.github %}', 'es')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{{% ifversion ghec %}', 'es')).toBe('{% ifversion ghec %}')
      expect(fix('{{%endif %}', 'es')).toBe('{% endif %}')
      expect(fix('{{%else %}', 'es')).toBe('{% else %}')
      expect(fix('{{%raw %}', 'es')).toBe('{% raw %}')
      expect(fix('{{% raw %}', 'es')).toBe('{% raw %}')
    })

    test('rejoins broken bullet markers split across lines (all languages)', () => {
      const broken = '* \n              [AUTOTITLE](/orgs/transfer)'
      const expected = '* [AUTOTITLE](/orgs/transfer)'
      for (const lang of ['ja', 'de', 'es', 'fr', 'ko', 'pt', 'ru', 'zh']) {
        expect(fix(broken, lang)).toBe(expected)
      }
      expect(fix('*\n  [AUTOTITLE](/path)', 'ko')).toBe('* [AUTOTITLE](/path)')
      expect(fix('* \n  one\n* \n  two', 'fr')).toBe('* one\n* two')
      expect(fix('* normal\n* another', 'de')).toBe('* normal\n* another')

      const brokenHyphen = '- \n              [AUTOTITLE](/orgs/transfer)'
      const expectedHyphen = '- [AUTOTITLE](/orgs/transfer)'
      for (const lang of ['ja', 'de', 'es', 'fr', 'ko', 'pt', 'ru', 'zh']) {
        expect(fix(brokenHyphen, lang)).toBe(expectedHyphen)
      }
      expect(fix('-\n  [AUTOTITLE](/path)', 'ko')).toBe('- [AUTOTITLE](/path)')
      expect(fix('- \n  one\n- \n  two', 'fr')).toBe('- one\n- two')
      expect(fix('- normal\n- another', 'de')).toBe('- normal\n- another')
    })

    test('rejoins broken table cells split across lines (all languages)', () => {
      const broken = '|\n              **クラウドとサーバー**             | 説明'
      const expected = '| **クラウドとサーバー**             | 説明'
      for (const lang of ['ja', 'de', 'es', 'fr', 'ko', 'pt', 'ru', 'zh']) {
        expect(fix(broken, lang)).toBe(expected)
      }
      expect(fix('|   \n  cell text', 'zh')).toBe('| cell text')
      expect(fix('| a | b |\n| c | d |', 'es')).toBe('| a | b |\n| c | d |')
    })

    test('rejoins table cells split across several continuation lines', () => {
      const broken =
        '|\n              {{ model.name }}\n' +
        "              {% if model.name == 'X' %}[^x]{% endif %} | {% if model.pro %}yes{% endif %} |"
      const expected =
        "| {{ model.name }}{% if model.name == 'X' %}[^x]{% endif %} | {% if model.pro %}yes{% endif %} |"
      for (const lang of ['ja', 'de', 'es', 'fr', 'ko', 'pt', 'ru', 'zh']) {
        expect(fix(broken, lang)).toBe(expected)
      }

      expect(fix('|\n      one |\n      two |\n      three |', 'fr')).toBe('| one |two |three |')

      expect(fix('|\n              cell text', 'fr')).toBe('| cell text')

      expect(fix('|\n  cell text', 'fr')).toBe('| cell text')

      expect(fix('|\n      one\n|\n      two', 'fr')).toBe('| one\n| two')

      expect(fix('|\n      cell one\n      cell two', 'fr')).toBe('| cell one cell two')
    })

    test('keeps legitimate endif tags when the opener is a bare if (fr)', () => {
      const content = "{% if model.name == 'X' %}[^x]{% endif %}"
      expect(fix(content, 'fr')).toBe(content)

      expect(fix('Some text {% endif %}', 'fr')).toBe('Some text ')
    })

    test('rejoins dangling heading markers (all languages)', () => {
      const broken = '### \n              {% data variables.product.github %} の使用'
      const expected = '### {% data variables.product.github %} の使用'
      for (const lang of ['ja', 'de', 'es', 'fr', 'ko', 'pt', 'ru', 'zh']) {
        expect(fix(broken, lang)).toBe(expected)
      }
      expect(fix('# \n              Title', 'ja')).toBe('# Title')
      expect(fix('###### \n              Title', 'ja')).toBe('###### Title')
      expect(fix('   ### \n              Title', 'ja')).toBe('   ### Title')
      expect(fix('### Already correct', 'ja')).toBe('### Already correct')
      expect(fix('    ###\n              code', 'ja')).toBe('    ###\ncode')
      expect(fix('### \n  Title', 'ja')).toBe('### \n  Title')
    })

    test('rejoins dangling blockquote markers (all languages)', () => {
      const broken = '> \n              {% data variables.product.github %} は preview 中です。'
      const expected = '> {% data variables.product.github %} は preview 中です。'
      for (const lang of ['ja', 'de', 'es', 'fr', 'ko', 'pt', 'ru', 'zh']) {
        expect(fix(broken, lang)).toBe(expected)
      }
      expect(fix('  > \n              Quote', 'ja')).toBe('  > Quote')
      expect(fix('> Already correct', 'ja')).toBe('> Already correct')
      expect(fix('>\n> Continued blockquote', 'ja')).toBe('>\n> Continued blockquote')
    })

    test('rejoins dangling bold-open after a marker (all languages)', () => {
      const broken =
        '* **\n              {% data variables.product.prodname_copilot_short %}へのアクセス**。 More text'
      const expected =
        '* **{% data variables.product.prodname_copilot_short %}へのアクセス**。 More text'
      for (const lang of ['ja', 'de', 'es', 'fr', 'ko', 'pt', 'ru', 'zh']) {
        expect(fix(broken, lang)).toBe(expected)
      }
      expect(fix('1. **\n              Important**: text', 'ja')).toBe('1. **Important**: text')
      expect(fix('### **\n              Bold heading**', 'ja')).toBe('### **Bold heading**')
      expect(fix('> **\n              Quoted bold**', 'ja')).toBe('> **Quoted bold**')
      expect(fix('| **\n              Cell bold** | x', 'ja')).toBe('| **Cell bold** | x')
      expect(fix('**\n              text', 'ja')).toBe('**\ntext')
    })

    test('rejoins dangling ordered-list markers (all languages)', () => {
      const broken =
        '1. \n              {% data variables.product.prodname_vscode %}では、サイドバーの拡張機能アイコンをクリックします。'
      const expected =
        '1. {% data variables.product.prodname_vscode %}では、サイドバーの拡張機能アイコンをクリックします。'
      for (const lang of ['ja', 'de', 'es', 'fr', 'ko', 'pt', 'ru', 'zh']) {
        expect(fix(broken, lang)).toBe(expected)
      }
      expect(fix('2. \n              Content', 'ja')).toBe('2. Content')
      expect(fix('10. \n              Content', 'ja')).toBe('10. Content')
      expect(fix('   1. \n              Indented', 'ja')).toBe('   1. Indented')
      expect(fix('1. Already correct', 'ja')).toBe('1. Already correct')
      expect(fix('1. \n  Content', 'ja')).toBe('1. \n  Content')
    })

    test('does not modify content inside fenced code blocks', () => {
      const fenced = '```md\n### \n              Heading example\n```'
      expect(fix(fenced, 'ja')).toBe(fenced)
      const tilde = '~~~md\n> \n              Quote example\n~~~'
      expect(fix(tilde, 'ja')).toBe(tilde)
      const boldFenced = '```md\n* **\n              bold example**\n```'
      expect(fix(boldFenced, 'ja')).toBe(boldFenced)
    })

    test('does not modify YAML frontmatter', () => {
      const fm = `---
title: Example
intro: >
              Multiline
              continued
versions:
  fpt: '*'
---

### 
              Real heading after frontmatter`
      const expected = `---
title: Example
intro: >
              Multiline
              continued
versions:
  fpt: '*'
---

### Real heading after frontmatter`
      expect(fix(fm, 'ja')).toBe(expected)
    })

    test('frontmatter containing fence-like characters does not break body fence tracking', () => {
      const fm = `---
title: Example
intro: |
  \`\`\`
  fence-like text inside frontmatter
  \`\`\`
---

### 
              Real heading after frontmatter`
      const expected = `---
title: Example
intro: |
  \`\`\`
  fence-like text inside frontmatter
  \`\`\`
---

### Real heading after frontmatter`
      expect(fix(fm, 'ja')).toBe(expected)
    })

    test('does not collapse nested-list indented code blocks', () => {
      const nested = '1. Run this command:\n\n      gh auth login'
      expect(fix(nested, 'ja')).toBe(nested)
    })

    test('strips standalone deeply-indented paragraph lines (all languages)', () => {
      const broken =
        '### MCP サーバーの手動での構成\n\n              {% data variables.product.prodname_vscode %}で MCP サーバーを構成するには、...'
      const expected =
        '### MCP サーバーの手動での構成\n\n{% data variables.product.prodname_vscode %}で MCP サーバーを構成するには、...'
      for (const lang of ['ja', 'de', 'es', 'fr', 'ko', 'pt', 'ru', 'zh']) {
        expect(fix(broken, lang)).toBe(expected)
      }
      expect(fix('         content', 'ja')).toBe('content')
      expect(fix('        content', 'ja')).toBe('        content')
      expect(fix('Para one.\n\n              Para two.\n\nPara three.', 'ja')).toBe(
        'Para one.\n\nPara two.\n\nPara three.',
      )
    })

    test('does not strip content inside 4-space-indented fences (list code blocks)', () => {
      const fenced = [
        '1. Add this config:',
        '',
        '    ```json copy',
        '    {',
        '      "key": "value",',
        '      "nested": {',
        '        "deep": true',
        '      }',
        '    }',
        '    ```',
      ].join('\n')
      expect(fix(fenced, 'ja')).toBe(fenced)
    })
  })

  describe('Edge cases', () => {
    test('handles empty string', () => {
      expect(fix('', 'es')).toBe('')
      expect(fix('', 'ja')).toBe('')
      expect(fix('', 'ru')).toBe('')
    })

    test('handles content with no Liquid tags', () => {
      const plain = 'This is plain text with no Liquid tags at all.'
      expect(fix(plain, 'es')).toBe(plain)
      expect(fix(plain, 'ja')).toBe(plain)
    })

    test('handles content with only valid Liquid tags', () => {
      const valid =
        '{% data variables.product.github %} is great. {% ifversion ghec %}Yes{% endif %}'
      expect(fix(valid, 'es')).toBe(valid)
    })

    test('handles multiple corruptions in same line', () => {
      const input = '{{% данных variables.product.github %}} и {{% данных reusables.foo %}}'
      const result = fix(input, 'ru')
      expect(result).toContain('{% data variables.product.github %}')
      expect(result).toContain('{% data reusables.foo %}')
    })

    test('handles unknown language code gracefully', () => {
      const input = '{% data variables.product.github %}'
      expect(fix(input, 'xx')).toBe(input)
    })

    test('handles missing context gracefully', () => {
      const result = correctTranslatedContentStrings('{% data variables.product.github %}', '', {})
      expect(result).toBe('{% data variables.product.github %}')
    })

    test('preserves valid HTML within content', () => {
      const input = '<div class="ghd-tool"><p>{% data variables.product.github %}</p></div>'
      expect(fix(input, 'es')).toBe(input)
    })

    test('handles very long single lines', () => {
      const longLine = '{% data variables.product.github %} '.repeat(500)
      const result = fix(longLine, 'es')
      expect(result).not.toBe('')
      expect(result).toContain('{% data variables.product.github %}')
    })

    test('combined corruptions chain correctly', () => {
      const input = '{{% данных variables.product.github %}}'
      const result = fix(input, 'ru')
      expect(result).toBe('{% data variables.product.github %}')
    })

    test('Russian rearranged elsif', () => {
      const input = '{% ifversion ghec %}content{% Эльсиф %}other{% endif %}'
      const result = fix(input, 'ru')
      expect(result).toContain('{% else %}')
    })
  })

  describe('Performance regression', () => {
    test('linebreak recovery does not degrade quadratically on large content', () => {
      const tagCount = 500
      const content = Array(tagCount).fill('{% endif %} ').join('some text ')
      const english = content.replace(/\} /g, '}\n')

      const start = performance.now()
      fix(content, 'es', english)
      const elapsed = performance.now() - start

      // Generous threshold for CI; a quadratic regression would take multiple seconds.
      expect(elapsed).toBeLessThan(500)
    })

    test('handles large real-world page content efficiently', () => {
      const block = `
{% ifversion ghec %}
{% data variables.product.prodname_copilot %} está disponible.
{% else %}
Solo para enterprise.
{% endif %}

Para más información, consulta "[AUTOTITLE](/path)".

| Columna | Descripción |
|---|---|
| {% data variables.product.prodname_copilot_short %} | Herramienta de IA |
`
      const largeContent = block.repeat(100)
      const largeEnglish = largeContent
        .replace(/está disponible/g, 'is available')
        .replace(/Solo para enterprise/g, 'Enterprise only')

      const start = performance.now()
      for (let i = 0; i < 10; i++) {
        fix(largeContent, 'es', largeEnglish)
      }
      const elapsed = performance.now() - start

      // Generous threshold for CI; a quadratic regression would take multiple seconds.
      expect(elapsed).toBeLessThan(2000)
    })

    test('split-based raw→endraw does not backtrack on large content', () => {
      const prefix = `{% raw %}${'a'.repeat(50000)}`
      const suffix = `{% конец %}{% raw %}${'b'.repeat(25000)}`
      const content = prefix + suffix

      const start = performance.now()
      const result = fix(content, 'ru')
      const elapsed = performance.now() - start

      expect(result).toContain('{% endraw %}')
      // Generous threshold for CI; catastrophic backtracking would take multiple seconds.
      expect(elapsed).toBeLessThan(2000)
    })

    test('large content without raw tags is not penalized', () => {
      const content = '{% ifversion ghec %}hello{% endif %}\n'.repeat(2000)

      const start = performance.now()
      fix(content, 'ru')
      const elapsed = performance.now() - start

      // Generous threshold; regression would take multiple seconds.
      expect(elapsed).toBeLessThan(2000)
    })
  })

  describe('SCRAPE-6548 per-file fixes', () => {
    function fixAt(content: string, code: string, relativePath: string) {
      return correctTranslatedContentStrings(content, '', {
        code,
        relativePath,
        skipOrphanStripping: true,
      })
    }

    test('pt: {%datavariables (no spaces) → {% data variables', () => {
      expect(fix('{%datavariables.product.github %}', 'pt')).toBe(
        '{% data variables.product.github %}',
      )
      expect(fix('{%-datavariables.product.github %}', 'pt')).toBe(
        '{%- data variables.product.github %}',
      )
    })

    test('pt: stray space after {% data variables.product.', () => {
      expect(fix('{% data variables.product. prodname_ghe_cloud %}', 'pt')).toBe(
        '{% data variables.product.prodname_ghe_cloud %}',
      )
      expect(fix('{%- data variables.product. prodname_ghe_server %}', 'pt')).toBe(
        '{%- data variables.product.prodname_ghe_server %}',
      )
    })

    test('pt: leaves correct path alone', () => {
      const ok = '{% data variables.product.prodname_ghe_cloud %}'
      expect(fix(ok, 'pt')).toBe(ok)
    })

    test('fr: missing-% in {% ifversion ghes} / {% elsif ghec or ghes}', () => {
      expect(fix('{% ifversion ghes}', 'fr')).toBe('{% ifversion ghes %}')
      expect(fix('{% elsif ghec or ghes}', 'fr')).toBe('{% elsif ghec or ghes %}')
    })

    test('fr: {% des … variables.X %} → {% data variables.X %}', () => {
      expect(fix('{% des instances de variables.product.prodname_ghe_server %}', 'fr')).toBe(
        '{% data variables.product.prodname_ghe_server %}',
      )
    })

    test('fr: leaves unrelated `des` prose alone', () => {
      const ok = 'Les métriques des données sont utiles.'
      expect(fix(ok, 'fr')).toBe(ok)
    })

    test('ko: username-changes intro orphan-endif fix', () => {
      const broken =
        '인스턴스에서 기본 제공 인증{% endif %}를 사용하는 경우 {% data variables.product.github %} 계정 {% ifversion ghes %}의 사용자 이름을 변경할 수 있습니다.'
      const out = fixAt(broken, 'ko', 'account-and-profile/concepts/username-changes.md')
      expect(out).not.toContain('{% endif %}를')
      expect(out).toContain('{% endif %}')
      expect(out).toContain('{% ifversion ghes %}')
    })

    test('zh: username-changes intro orphan-endif fix', () => {
      const broken =
        '如果实例使用内置身份验证{% endif %}，则可以更改 {% data variables.product.github %} 帐户 {% ifversion ghes %} 的用户名。'
      const out = fixAt(broken, 'zh', 'account-and-profile/concepts/username-changes.md')
      expect(out).not.toContain('{% endif %}，')
      expect(out).toContain('{% endif %}')
    })

    test('zh: security-log-events markdown duplicate ifversion ghes', () => {
      const broken = '> * {% ifversion ghes %} 本文包含最新版本'
      expect(fix(broken, 'zh')).toBe('> * 本文包含最新版本')
    })

    test('de: permissions-of-custom-organization-roles intro append endif', () => {
      const broken =
        'Mit angepassten Organisationsrollen kannst du den Zugriff auf die Einstellungen deiner {% ifversion org-custom-role-with-repo-permissions %}Organisation und die Repositories{% else %}einer Organisation steuern.'
      const out = fixAt(
        broken,
        'de',
        'organizations/managing-peoples-access-to-your-organization-with-roles/permissions-of-custom-organization-roles.md',
      )
      expect(out).toContain('{% endif %} steuern.')
    })

    test('ru: permissions-of-custom-organization-roles intro append endif', () => {
      const broken =
        'Вы можете управлять доступом к параметрам и репозиториям организации {% ifversion org-custom-role-with-repo-permissions %}, а также к параметрам организации {% else %}организации с пользовательскими ролями организации.'
      const out = fixAt(
        broken,
        'ru',
        'organizations/managing-peoples-access-to-your-organization-with-roles/permissions-of-custom-organization-roles.md',
      )
      expect(out).toMatch(/\{% endif %\}$/)
    })

    test('ja: scim/index title rebalances tags', () => {
      const broken =
        'SCIM{% endif %} を使用したエンタープライズ マネージド ユーザー{% else %} 向けのプロビジョニング アカウント{% ifversion ghec %}'
      const out = fix(broken, 'ja')
      expect(out).toMatch(/^\{% ifversion ghec %\}/)
      expect(out).toMatch(/\{% endif %\}$/)
      expect(out.match(/\{% endif %\}/g) || []).toHaveLength(1)
    })

    test('es: deduplication reusable appends endif when scoped by dottedPath', () => {
      const broken = 'tienen prioridad sobre el envío automático de dependencias.\n1. Otra cosa.'
      const out = correctTranslatedContentStrings(broken, '', {
        code: 'es',
        dottedPath: 'reusables.dependency-graph.deduplication',
        skipOrphanStripping: true,
      })
      expect(out).toContain(
        'tienen prioridad sobre el envío automático de dependencias.{% endif %}\n',
      )
    })

    test('es: deduplication reusable also fires when scoped by relativePath', () => {
      const broken = 'tienen prioridad sobre el envío automático de dependencias.\n1. Otra cosa.'
      const out = correctTranslatedContentStrings(broken, '', {
        code: 'es',
        relativePath: 'data/reusables/dependency-graph/deduplication.md',
        skipOrphanStripping: true,
      })
      expect(out).toContain(
        'tienen prioridad sobre el envío automático de dependencias.{% endif %}\n',
      )
    })

    test('es: deduplication fix does NOT fire on unrelated paths', () => {
      const text = 'tienen prioridad sobre el envío automático de dependencias.\n1. Otra.'
      const out = correctTranslatedContentStrings(text, '', {
        code: 'es',
        relativePath: 'some/other/file.md',
        skipOrphanStripping: true,
      })
      expect(out).toBe(text)
    })
  })

  describe('SCRAPE-6572 per-file fixes', () => {
    test('ko: configuring-access-to-private-registries-for-dependabot intro missing endif', () => {
      const broken =
        '자체 호스팅된 실행기에서 실행 중인 {% data variables.product.prodname_dependabot %}에 대한 액세스를 구성할 수도 있습니다.{% data variables.product.prodname_dependabot %}'
      const out = fix(broken, 'ko')
      expect(out).toContain('{% endif %}')
      expect(out).not.toMatch(
        /구성할 수도 있습니다\.\{% data variables\.product\.prodname_dependabot %\}$/,
      )
    })

    test('ru: viewing-a-projects-contributors intro swapped endif/ifversion', () => {
      const broken =
        'Вы можете увидеть, кто внес{% endif %} коммиты в репозиторий{% ifversion fpt or ghec %} и его зависимости.'
      const out = fix(broken, 'ru')
      expect(out).not.toContain('внес{% endif %}')
      expect(out).toMatch(/\{% ifversion fpt or ghec %\} и его зависимости\{% endif %\}\.$/)
    })
  })

  describe('SCRAPE-6608 per-file fixes', () => {
    test('ja: enabling-github-advanced-security-for-your-enterprise title closes ghas-products', () => {
      const broken =
        '{% data variables.product.prodname_GHAS %}\n{% ifversion ghas-products %}製品をあなたの企業のために有効にする'
      const out = fix(broken, 'ja')
      expect(out).toBe(
        '{% data variables.product.prodname_GHAS %}\n{% ifversion ghas-products %}製品{% endif %}をあなたの企業のために有効にする',
      )
    })

    test('ko: permissions-of-custom-organization-roles intro closes org-custom-role conditional', () => {
      const broken =
        '사용자 지정 조직 역할을 사용하여 {% ifversion org-custom-role-with-repo-permissions %}조직의 설정 및 리포지토리{% else %}에 대한 액세스를 제어할 수 있습니다.'
      const out = fix(broken, 'ko')
      expect(out).toBe(
        '사용자 지정 조직 역할을 사용하여 {% ifversion org-custom-role-with-repo-permissions %}조직의 설정 및 리포지토리{% else %}조직의 설정{% endif %}에 대한 액세스를 제어할 수 있습니다.',
      )
    })

    test('zh: permissions-of-custom-organization-roles intro closes org-custom-role conditional', () => {
      const broken =
        '可以使用自定义组织角色控制对 {% ifversion org-custom-role-with-repo-permissions %}组织的设置和存储库{% else %} 的访问权限。'
      const out = fix(broken, 'zh')
      expect(out).toBe(
        '可以使用自定义组织角色控制对 {% ifversion org-custom-role-with-repo-permissions %}组织的设置和存储库{% else %}组织的设置{% endif %} 的访问权限。',
      )
    })
  })

  describe('SCRAPE-6642 per-file fixes', () => {
    test('es: configuring-scim-provisioning-with-okta title closes ghec conditional', () => {
      const broken =
        'Configuración de la autenticación de {% ifversion ghec %}SCIM{% else %} con Okta'
      expect(fix(broken, 'es')).toBe(
        'Configuración de la autenticación de {% ifversion ghec %}SCIM{% else %} con Okta{% endif %}',
      )
    })

    test('zh: configuring-scim-provisioning-with-okta intro unswaps endif/ifversion', () => {
      const broken =
        '在{% data variables.product.prodname_dotcom_the_website %}或{% data variables.enterprise.data_residency_site %}{% endif %}上的企业{% ifversion ghec %}进行通信。'
      expect(fix(broken, 'zh')).toBe(
        '的企业{% ifversion ghec %}在{% data variables.product.prodname_dotcom_the_website %}或{% data variables.enterprise.data_residency_site %}{% endif %}进行通信。',
      )
    })

    test('ru: configuring-scim-provisioning-with-okta title unswaps branches', () => {
      const broken =
        'Настройка {% ifversion ghec %}аутентификации и{% endif %} провизионирования SCIM{% else %}с помощью Okta'
      expect(fix(broken, 'ru')).toBe(
        'Настройка {% ifversion ghec %}SCIM{% else %}аутентификации и{% endif %} провизионирования с помощью Okta',
      )
    })

    test('ko: configuring-code-scanning-for-your-appliance intro closes ifversion', () => {
      const broken =
        '에서 {% data variables.product.prodname_dotcom %}.{% ifversion default-setup-self-hosted-runners-GHEC %}'
      expect(fix(broken, 'ko')).toBe(
        '에서 {% data variables.product.prodname_dotcom %}.{% endif %}',
      )
    })

    test('de: configuring-authentication-and-provisioning-with-pingfederate intro unswaps branches', () => {
      const broken =
        '{% ifversion ghes %}ein, um Authentifizierung und Provisionierung für {% data variables.product.prodname_emus %} auf {% data variables.product.prodname_dotcom_the_website %} oder {% data variables.enterprise.data_residency_site %}{% endif %} für Ihr Unternehmen{% else %} zentral zu verwalten.'
      expect(fix(broken, 'de')).toBe(
        '{% ifversion ghes %}ein, um Authentifizierung und Provisionierung für Ihr Unternehmen zentral zu verwalten{% else %}für {% data variables.product.prodname_emus %} auf {% data variables.product.prodname_dotcom_the_website %} oder {% data variables.enterprise.data_residency_site %}{% endif %}.',
      )
    })

    test('de: configure-access-to-private-registries intro restores endif', () => {
      const broken =
        'auf selbst-gehosteten Runnern ausführen.{% data variables.product.prodname_dependabot %}'
      expect(fix(broken, 'de')).toBe('auf selbst-gehosteten Runnern ausführen.{% endif %}')
    })
  })

  describe('SCRAPE-6732 per-file fixes', () => {
    test('ru: viewing-and-managing-a-users-saml-access intro reorders orphaned else', () => {
      const broken =
        'Вы можете просматривать и отзывать связанную личность, активные сессии и авторизованные учетные{% else %}данные {% ifversion ghec %}SAML{% endif %} участника предприятия.'
      const fixed =
        'Вы можете просматривать и отзывать {% ifversion ghec %}связанную личность, активные сессии и авторизованные учетные данные{% else %}активные сессии SAML{% endif %} участника предприятия.'
      expect(fix(broken, 'ru')).toBe(fixed)
      expect(fix(fixed, 'ru')).toBe(fixed)
    })
  })

  describe('SCRAPE-6781 per-file fixes', () => {
    test('pt: enabling-or-disabling-github-codespaces-for-your-organization intro reorders tags', () => {
      const broken =
        'Você pode controlar quais usuários podem usar {% data variables.product.prodname_github_codespaces %} nos repositórios internos e {% endif %}privados {% ifversion ghec %}da sua organização.'
      const fixed =
        'Você pode controlar quais usuários podem usar {% data variables.product.prodname_github_codespaces %} nos repositórios privados {% ifversion ghec %}e internos {% endif %}da sua organização.'
      expect(fix(broken, 'pt')).toBe(fixed)
      expect(fix(fixed, 'pt')).toBe(fixed)
    })

    test('ko: reinstating-a-former-member-of-your-organization intro reorders tags', () => {
      const broken =
        '이전 조직 구성원을 초대하여{% else %}조직에 이전 멤버를{% endif%} 다시 추가하고 해당 사용자의 이전 역할, 액세스 권한, 포크 및 설정을 복원할지 여부를 선택할 수 {% ifversion fpt or ghec %}있습니다.'
      const fixed =
        '{% ifversion fpt or ghec %}이전 조직 구성원을 초대하여{% else %}조직에 이전 멤버를{% endif %} 다시 추가하고 해당 사용자의 이전 역할, 액세스 권한, 포크 및 설정을 복원할지 여부를 선택할 수 있습니다.'
      expect(fix(broken, 'ko')).toBe(fixed)
      expect(fix(fixed, 'ko')).toBe(fixed)
    })
  })

  describe('technical-content#8077 per-file fixes', () => {
    async function expectRenders(content: string) {
      await render(content, 'free-pro-team@latest')
      await render(content, ghesVersion)
    }

    test('pt: viewing-metrics-for-pull-request-alerts intro adds missing endif', async () => {
      const broken =
        'Monitore como {% data variables.product.prodname_codeql %}{% ifversion ai-powered-security-detections %} e AI Scan funcionam em solicitações de pull em suas organizações.'
      const fixed =
        'Monitore como {% data variables.product.prodname_codeql %}{% ifversion ai-powered-security-detections %} e AI Scan{% endif %} funcionam em solicitações de pull em suas organizações.'
      expect(fix(broken, 'pt')).toBe(fixed)
      expect(fix(fixed, 'pt')).toBe(fixed)
      await expectRenders(fixed)
    })

    test('zh: code-scanning-on-pull-requests intro swaps endif and ifversion', async () => {
      const broken =
        '了解 {% endif %}{% data variables.product.prodname_codeql %} 和 AI 扫描{% ifversion ai-powered-security-detections %}如何查找并帮助防止整个组织中的拉取请求漏洞。'
      const fixed =
        '了解 {% data variables.product.prodname_codeql %}{% ifversion ai-powered-security-detections %} 和 AI 扫描{% endif %}如何查找并帮助防止整个组织中的拉取请求漏洞。'
      expect(fix(broken, 'zh')).toBe(fixed)
      expect(fix(fixed, 'zh')).toBe(fixed)
      await expectRenders(fixed)
    })

    test('zh: download-license-use intro restores ifversion order', async () => {
      const broken =
        '获取有关{% data variables.product.github %}、{% data variables.product.prodname_code_quality_short %}{% endif %}、{% data variables.product.prodname_copilot_short %}{% ifversion code-quality %}和{% data variables.product.prodname_AS %}许可证消耗情况的数据。'
      const fixed =
        '获取有关{% data variables.product.github %}、{% data variables.product.prodname_copilot_short %}{% ifversion code-quality %}、{% data variables.product.prodname_code_quality_short %}{% endif %}和{% data variables.product.prodname_AS %}许可证消耗情况的数据。'
      expect(fix(broken, 'zh')).toBe(fixed)
      expect(fix(fixed, 'zh')).toBe(fixed)
      await expectRenders(fixed)
    })

    test('zh: searching-code intro adds missing endif', async () => {
      const broken =
        '{% ifversion code-search-upgrade %}仅在使用代码搜索 API 时，才需要使用旧代码搜索语法{% else %}。您可以通过在任何组合中使用这些代码搜索限定符来搜索代码并缩小结果范围{% data variables.product.github %}。'
      const fixed =
        '{% ifversion code-search-upgrade %}仅在使用代码搜索 API 时，才需要使用旧代码搜索语法{% else %}您可以通过在任何组合中使用这些代码搜索限定符来搜索代码并缩小结果范围{% data variables.product.github %}{% endif %}。'
      expect(fix(broken, 'zh')).toBe(fixed)
      expect(fix(fixed, 'zh')).toBe(fixed)
      await expectRenders(fixed)
    })

    test('ko: code-scanning-on-pull-requests intro swaps endif and ifversion', async () => {
      const broken =
        '{% endif %}\n              {% data variables.product.prodname_codeql %} 및 AI Scan{% ifversion ai-powered-security-detections %}이 조직 전체의 풀 리퀘스트에서 취약성을 찾아내고 방지하는 데 도움을 주는 방법을 이해합니다.'
      const fixed =
        '{% data variables.product.prodname_codeql %}{% ifversion ai-powered-security-detections %} 및 AI Scan{% endif %}이 조직 전체의 풀 리퀘스트에서 취약성을 찾아내고 방지하는 데 도움을 주는 방법을 이해합니다.'
      expect(fix(broken, 'ko')).toBe(fixed)
      expect(fix(fixed, 'ko')).toBe(fixed)
      await expectRenders(fixed)
    })
  })

  describe('technical-content#8326 per-file fixes', () => {
    async function expectRenders(content: string) {
      await render(content, 'free-pro-team@latest')
      await render(content, ghesVersion)
    }

    test('fr: viewing-metrics-for-pull-request-alerts intro swaps endif and ifversion', async () => {
      const broken =
        'Surveillez les performances de {% data variables.product.prodname_ai_scan %}{% endif %} et de {% data variables.product.prodname_codeql %}{% ifversion ai-powered-security-detections %} dans les pull requests de vos organisations.'
      const fixed =
        'Surveillez les performances de {% data variables.product.prodname_codeql %}{% ifversion ai-powered-security-detections %} et de {% data variables.product.prodname_ai_scan %}{% endif %} dans les pull requests de vos organisations.'
      expect(fix(broken, 'fr')).toBe(fixed)
      expect(fix(fixed, 'fr')).toBe(fixed)
      await expectRenders(fixed)
    })

    test('ko: code-scanning-on-pull-requests intro swaps endif and ifversion', async () => {
      const broken =
        '\n              {% data variables.product.prodname_ai_scan %}\n              {% endif %} 및 {% data variables.product.prodname_codeql %}{% ifversion ai-powered-security-detections %}가 조직 전체의 끌어오기 요청에서 취약성을 찾아내고 방지하는 데 어떻게 도움이 되는지 알아보세요.'
      const fixed =
        '{% data variables.product.prodname_codeql %}{% ifversion ai-powered-security-detections %} 및 {% data variables.product.prodname_ai_scan %}{% endif %}가 조직 전체의 끌어오기 요청에서 취약성을 찾아내고 방지하는 데 어떻게 도움이 되는지 알아보세요.'
      expect(fix(broken, 'ko')).toBe(fixed)
      expect(fix(fixed, 'ko')).toBe(fixed)
      await expectRenders(fixed)
    })
  })

  describe('es: you-can-fork.md per-file fix', () => {
    test('replaces leading elsif with ifversion', () => {
      const broken = '{% elsif ghes or ghec %} Puedes bifurcar...'
      const fixed = '{% ifversion ghes or ghec %} Puedes bifurcar...'
      const ctx = {
        code: 'es',
        relativePath: 'data/reusables/repositories/you-can-fork.md',
        skipOrphanStripping: true,
      }
      expect(correctTranslatedContentStrings(broken, '', ctx)).toBe(fixed)
      expect(correctTranslatedContentStrings(fixed, '', ctx)).toBe(fixed)
    })

    test('does not affect other es content', () => {
      const other = '{% elsif ghes or ghec %} other content'
      expect(fix(other, 'es')).toBe(other)
    })
  })

  describe('fr: stray < before plan name in ifversion', () => {
    test('removes stray < before plan name in ifversion', () => {
      expect(fix('{% ifversion <ghec %}foo{% endif %}', 'fr')).toBe(
        '{% ifversion ghec %}foo{% endif %}',
      )
      expect(fix('{% ifversion <fpt %}foo{% endif %}', 'fr')).toBe(
        '{% ifversion fpt %}foo{% endif %}',
      )
      expect(fix('{% elsif <ghes %}foo{% endif %}', 'fr')).toBe('{% elsif ghes %}foo{% endif %}')
    })

    test('does not affect valid fr ifversion tags', () => {
      expect(fix('{% ifversion ghec %}foo{% endif %}', 'fr')).toBe(
        '{% ifversion ghec %}foo{% endif %}',
      )
    })
  })

  describe('fr: translated classroom reusable per-file fix', () => {
    test('restores canonical reusable tag', () => {
      const broken = '{% reusable (fr) classroom.vous-pouvez-créer-une-pull-request-pour-retour %}'
      const fixed = '{% data reusables.classroom.you-can-create-a-pull-request-for-feedback %}'
      expect(fix(broken, 'fr')).toBe(fixed)
      expect(fix(fixed, 'fr')).toBe(fixed)
    })
  })

  describe('ko: about-READMEs.md per-file fix', () => {
    test('removes orphan endif before first ifversion', () => {
      const broken = '파일{% endif %}{% ifversion fpt or ghec %}, 기여'
      const fixed = '파일{% ifversion fpt or ghec %}, 기여'
      const ctx = {
        code: 'ko',
        relativePath: 'data/reusables/repositories/about-READMEs.md',
        skipOrphanStripping: true,
      }
      expect(correctTranslatedContentStrings(broken, '', ctx)).toBe(fixed)
      expect(correctTranslatedContentStrings(fixed, '', ctx)).toBe(fixed)
    })

    test('does not affect other ko content', () => {
      const other = 'foo{% endif %}{% ifversion fpt or ghec %}, bar'
      expect(fix(other, 'ko')).toBe(other)
    })
  })

  describe('ja: audit-log-search-by-repo.md per-file fix', () => {
    test('restores trim dash and missing endif', () => {
      const broken =
        '{% ifversion ghec or fpt %}\n* `repo:my-org/our-repo` は、`my-org` 組織内の `our-repo` リポジトリで発生したすべてのイベントを検索します。\n* `repo:my-org/our-repo repo:my-org/another-repo` は、`my-org`組織内の `our-repo` および `another-repo` リポジトリで発生したすべてのイベントを検索します。\n* `-repo:my-org/not-this-repo` は、`my-org` 組織内の `not-this-repo` リポジトリで発生したすべてのイベントを除外します。\n\n`repo` 修飾子内にアカウント名を含める必要があります。`repo:our-repo` を検索するだけでは作動しません。'
      const fixed =
        '{%- ifversion ghec or fpt %}\n* `repo:my-org/our-repo` は、`my-org` 組織内の `our-repo` リポジトリで発生したすべてのイベントを検索します。\n* `repo:my-org/our-repo repo:my-org/another-repo` は、`my-org`組織内の `our-repo` および `another-repo` リポジトリで発生したすべてのイベントを検索します。\n* `-repo:my-org/not-this-repo` は、`my-org` 組織内の `not-this-repo` リポジトリで発生したすべてのイベントを除外します。\n\n`repo` 修飾子内にアカウント名を含める必要があります。`repo:our-repo` を検索するだけでは作動しません。{% endif %}'
      expect(fix(broken, 'ja')).toBe(fixed)
      expect(fix(fixed, 'ja')).toBe(fixed)
    })
  })

  describe('ja: assigning-users.md per-file fix', () => {
    test('reorders scrambled ifversion/else/endif', () => {
      const broken =
        'ユーザーまたはグループを IdP {% endif %} の {% ifversion ghec %} {% data variables.product.prodname_emu_idp_application %} アプリケーション {% else %} 関連アプリケーションに割り当てることで'
      const fixed =
        'ユーザーまたはグループを {% ifversion ghec %}{% data variables.product.prodname_emu_idp_application %} アプリケーション{% else %}IdP の関連アプリケーション{% endif %}に割り当てることで'
      expect(fix(broken, 'ja')).toBe(fixed)
      expect(fix(fixed, 'ja')).toBe(fixed)
    })
  })

  describe('ja: self-hosted-runner-management-permissions-required.md per-file fix', () => {
    test('reorders scrambled ifversion/elsif/endif', () => {
      const broken =
        'セルフホステッド ランナーは、リポジトリまたは Organization のいずれかに配置するか、{% data variables.product.prodname_ghe_server %}{% endif %} の {% data variables.product.prodname_dotcom %}{% elsif ghes %} Enterprise 設定の {% ifversion fpt or ghec %} Enterprise アカウント設定に配置することができます。'
      const fixed =
        'セルフホステッド ランナーは、リポジトリまたは Organization のいずれかに配置するか、{% ifversion fpt or ghec %}{% data variables.product.prodname_dotcom %} の Enterprise アカウント設定{% elsif ghes %}{% data variables.product.prodname_ghe_server %} の Enterprise 設定{% endif %}に配置することができます。'
      expect(fix(broken, 'ja')).toBe(fixed)
      expect(fix(fixed, 'ja')).toBe(fixed)
    })
  })

  describe('ja: codespaces/when-an-org-pays.md per-file fix', () => {
    test('reorders scrambled ifversion/elsif/endif', () => {
      const broken =
        'これには、パブリック リポジトリ、プライベート リポジトリ、および内部{% elsif fpt %}both パブリック リポジトリとプライベート リポジトリ{% endif %}{% ifversion ghec %}が含まれます。'
      const fixed =
        'これには、{% ifversion ghec %}パブリック リポジトリ、プライベート リポジトリ、および内部{% elsif fpt %}パブリック リポジトリとプライベート リポジトリの両方{% endif %}が含まれます。'
      expect(fix(broken, 'ja')).toBe(fixed)
      expect(fix(fixed, 'ja')).toBe(fixed)
    })
  })

  describe('zh: codespaces/when-an-org-pays.md per-file fix', () => {
    test('reorders scrambled ifversion/elsif/endif', () => {
      const broken =
        '这包括{% ifversion ghec %}公共存储库、专用存储库和{% endif %}内部{% elsif fpt %}存储库。'
      const fixed =
        '这包括{% ifversion ghec %}公共存储库、专用存储库和内部存储库{% elsif fpt %}公共存储库和专用存储库{% endif %}。'
      expect(fix(broken, 'zh')).toBe(fixed)
      expect(fix(fixed, 'zh')).toBe(fixed)
    })
  })

  describe('zh: permissions-statement-secrets-and-variables-organization.md per-file fix', () => {
    test('moves misplaced endif to close the ifversion block', () => {
      const broken =
        '具有“管理组织操作变量”或“管理组织操作机密”权限{% endif %}的组织所有者{% ifversion custom-org-roles %}和用户可以在组织级别创建机密或变量。'
      const fixed =
        '组织所有者{% ifversion custom-org-roles %}和具有“管理组织操作变量”或“管理组织操作机密”权限的用户{% endif %}可以在组织级别创建机密或变量。'
      expect(fix(broken, 'zh')).toBe(fixed)
      expect(fix(fixed, 'zh')).toBe(fixed)
    })
  })

  describe('zh: redirect-uri-wildcard-matching.md per-file fix', () => {
    test('reorders scrambled ifversion/else/endif', () => {
      const broken =
        '在 {% else %}2026 年 8 月 3 日{% data variables.product.prodname_ghe_server %}{% endif %} 3.24{% ifversion fpt or ghec %} 之前已启用单个回调 URL 的应用，其回调 URL 已启用通配符匹配。'
      const fixed =
        '在{% ifversion fpt or ghec %}2026 年 8 月 3 日{% else %}{% data variables.product.prodname_ghe_server %} 3.24{% endif %} 之前已启用单个回调 URL 的应用，其回调 URL 已启用通配符匹配。'
      expect(fix(broken, 'zh')).toBe(fixed)
      expect(fix(fixed, 'zh')).toBe(fixed)
    })
  })

  describe('ko: codespaces/when-an-org-pays.md per-file fix', () => {
    test('reorders scrambled ifversion/elsif/endif', () => {
      const broken =
        '여기에는 공용, 프라이빗 및 내부{% elsif fpt %}모두 공용 및 프라이빗{% endif %} 리포지토리가 포함됩니다{% ifversion ghec %}.'
      const fixed =
        '여기에는 {% ifversion ghec %}공용, 프라이빗 및 내부{% elsif fpt %}공용 및 프라이빗 모두{% endif %} 리포지토리가 포함됩니다.'
      expect(fix(broken, 'ko')).toBe(fixed)
      expect(fix(fixed, 'ko')).toBe(fixed)
    })
  })

  describe('ko: permissions-statement-secrets-and-variables-organization.md per-file fix', () => {
    test('moves misplaced endif to close the ifversion block', () => {
      const broken =
        '"조직 작업 변수 관리" 또는 "조직 작업 비밀 관리" 권한이{% endif %} 있는 조직 소유자{% ifversion custom-org-roles %} 및 사용자는 조직 수준에서 비밀 또는 변수를 만들 수 있습니다.'
      const fixed =
        '조직 소유자{% ifversion custom-org-roles %} 및 "조직 작업 변수 관리" 또는 "조직 작업 비밀 관리" 권한이 있는 사용자{% endif %}는 조직 수준에서 비밀 또는 변수를 만들 수 있습니다.'
      expect(fix(broken, 'ko')).toBe(fixed)
      expect(fix(fixed, 'ko')).toBe(fixed)
    })
  })

  describe('ko: redirect-uri-wildcard-matching.md per-file fix', () => {
    test('reorders scrambled ifversion/else/endif', () => {
      const broken =
        '2026{% else %}{% data variables.product.prodname_ghe_server %}년 8월 3일 3.24{% endif %} 이전에 {% ifversion fpt or ghec %}단일 콜백 URL을 사용하도록 설정된 앱에는 해당 콜백 URL에 대해 와일드카드 일치가 활성화되어 있습니다.'
      const fixed =
        '{% ifversion fpt or ghec %}2026년 8월 3일{% else %}{% data variables.product.prodname_ghe_server %} 3.24{% endif %} 이전에 단일 콜백 URL을 사용하도록 설정된 앱에는 해당 콜백 URL에 대해 와일드카드 일치가 활성화되어 있습니다.'
      expect(fix(broken, 'ko')).toBe(fixed)
      expect(fix(fixed, 'ko')).toBe(fixed)
    })
  })

  describe('ru: gated-features/ghas-ghec.md per-file fix', () => {
    const broken =
      '{% data variables.product.prodname_GH_code_security %}и доступны для аккаунтов и {% data variables.product.prodname_team %}{% data variables.product.prodname_ghe_cloud %}{% elsif ghes %}аккаунтов на {% data variables.product.prodname_ghe_server %}{% endif %}.{% ifversion fpt or ghec %}{% data variables.product.prodname_GH_secret_protection %}'
    const fixed =
      '{% data variables.product.prodname_GH_code_security %} и {% data variables.product.prodname_GH_secret_protection %} доступны для {% ifversion fpt or ghec %}аккаунтов на {% data variables.product.prodname_team %} и {% data variables.product.prodname_ghe_cloud %}{% elsif ghes %}аккаунтов на {% data variables.product.prodname_ghe_server %}{% endif %}.'

    test('moves ifversion tag back to the start of the conditional and reunites split data tags', () => {
      expect(fix(broken, 'ru')).toBe(fixed)
      expect(fix(fixed, 'ru')).toBe(fixed)
    })

    test('renders readable Russian on fpt and ghec, with the products separated', async () => {
      for (const version of ['free-pro-team@latest', 'enterprise-cloud@latest']) {
        const output = await render(fix(broken, 'ru'), version)
        expect(output).toBe(
          'GitHub Code Security и GitHub Secret Protection доступны для аккаунтов на GitHub Team и GitHub Enterprise Cloud.',
        )
      }
    })

    test('renders the ghes branch alone on ghes', async () => {
      const output = await render(fix(broken, 'ru'), ghesVersion)
      expect(output).toBe(
        'GitHub Code Security и GitHub Secret Protection доступны для аккаунтов на GitHub Enterprise Server.',
      )
    })
  })

  describe('ko: gated-features/ghas-ghec.md per-file fix', () => {
    const broken =
      '{% data variables.product.prodname_team %}의 {% ifversion fpt or ghec %}계정과 {% data variables.product.prodname_ghe_server %}{% endif %}의 {% data variables.product.prodname_ghe_cloud %}{% elsif ghes %}계정에서 사용할 수 있습니다.'
    const fixed =
      '{% ifversion fpt or ghec %}{% data variables.product.prodname_team %}의 계정과 {% data variables.product.prodname_ghe_cloud %}{% elsif ghes %}{% data variables.product.prodname_ghe_server %}의 계정{% endif %}에서 사용할 수 있습니다.'

    test('reconstructs the scrambled ifversion/elsif/endif structure', () => {
      expect(fix(broken, 'ko')).toBe(fixed)
      expect(fix(fixed, 'ko')).toBe(fixed)
    })

    test('renders only the cloud products on fpt and ghec', async () => {
      for (const version of ['free-pro-team@latest', 'enterprise-cloud@latest']) {
        const output = await render(fix(broken, 'ko'), version)
        expect(output).toBe('GitHub Team의 계정과 GitHub Enterprise Cloud에서 사용할 수 있습니다.')
      }
    })

    test('renders only the server product on ghes', async () => {
      const output = await render(fix(broken, 'ko'), ghesVersion)
      expect(output).toBe('GitHub Enterprise Server의 계정에서 사용할 수 있습니다.')
    })
  })

  describe('ko: change-retention-period-for-artifacts-logs.md per-file fix', () => {
    const broken =
      '1. {% ifversion ghes %} **아티팩트 및 로그 보존**의 "아티팩트, 로그 및 캐시 설정" 구역에서 새 값을 입력합니다.'
    const fixed =
      '1. {% ifversion ghes %}"아티팩트, 로그 및 캐시 설정" 구역의 {% endif %}**아티팩트 및 로그 보존**에서 새 값을 입력합니다.'

    test('scopes the unclosed ifversion tag to the GHES-only clause', () => {
      expect(fix(broken, 'ko')).toBe(fixed)
      expect(fix(fixed, 'ko')).toBe(fixed)
    })

    test('keeps the step on fpt and ghec without the GHES-only section name', async () => {
      for (const version of ['free-pro-team@latest', 'enterprise-cloud@latest']) {
        const output = await render(fix(broken, 'ko'), version)
        expect(output).toBe('1. **아티팩트 및 로그 보존**에서 새 값을 입력합니다.')
      }
    })

    test('keeps the GHES-only section name on ghes', async () => {
      const output = await render(fix(broken, 'ko'), ghesVersion)
      expect(output).toBe(
        '1. "아티팩트, 로그 및 캐시 설정" 구역의 **아티팩트 및 로그 보존**에서 새 값을 입력합니다.',
      )
    })
  })

  describe('ko: single-brace translated data reusables tag', () => {
    test('fixes the fully-translated single-brace save-settings tag', () => {
      expect(fix('{ 데이터 재사용 가능의 엔터프라이즈 관리 콘솔 설정 저장 }', 'ko')).toBe(
        '{% data reusables.enterprise_management_console.save-settings %}',
      )
    })

    test('fixes the fully-translated single-brace retention-periods tag', () => {
      expect(fix('{ 데이터 재사용 가능.감사_로그.보존_기간 }', 'ko')).toBe(
        '{% data reusables.audit_log.retention-periods %}',
      )
    })

    test('leaves already-correct translations unchanged', () => {
      const correct = '{% data reusables.enterprise_management_console.save-settings %}'
      expect(fix(correct, 'ko')).toBe(correct)
      const correct2 = '{% data reusables.audit_log.retention-periods %}'
      expect(fix(correct2, 'ko')).toBe(correct2)
    })
  })

  describe('universal: restores a trailing {% endif %} dropped at end of file', () => {
    const english = 'Some text is only shown{% ifversion fpt %} on the free plan{% endif %}'

    test('appends the missing endif when the translation drops it at end of file', () => {
      const broken = 'Algún texto solo se muestra{% ifversion fpt %} en el plan gratuito'
      const fixed =
        'Algún texto solo se muestra{% ifversion fpt %} en el plan gratuito{% endif %}\n'
      expect(fix(broken, 'es', english)).toBe(fixed)
    })

    test('leaves already-correct translations unchanged', () => {
      const correct =
        'Algún texto solo se muestra{% ifversion fpt %} en el plan gratuito{% endif %}'
      expect(fix(correct, 'es', english)).toBe(correct)
    })

    test('does not add an endif when the translation is already balanced', () => {
      const balanced = 'Texto normal sin condicionales.'
      expect(fix(balanced, 'es', 'Texto normal sin condicionales.')).toBe(balanced)
    })

    test('renders the conditional text once the endif is restored', async () => {
      const broken = 'Algún texto solo se muestra{% ifversion fpt %} en el plan gratuito'
      const output = await render(fix(broken, 'es', english), 'free-pro-team@latest')
      expect(output).toBe('Algún texto solo se muestra en el plan gratuito')
    })
  })

  describe('ru: configuring-custom-footers.md per-file fix', () => {
    const broken =
      'Вы можете настроить веб-интерфейс для вашего предприятия, чтобы отобразить настраиваемый нижний колонтитул с до пяти дополнительных ссылок. Настраиваемый нижний колонтитул по умолчанию отображается над нижним колонтитулов {% данных {% данных variables.product.prodname_dotcom %} нижнего колонтитула {% ghversion %}, для всех пользователей и участников совместной работы на всех страницах репозитория и организации для репозиториев и организаций, принадлежащих к корпоративным variables.location.product_location_enterprise{%endif %}.'
    const fixed =
      'Вы можете настроить веб-интерфейс для вашего предприятия, чтобы отобразить настраиваемый нижний колонтитул с до пяти дополнительных ссылок. Настраиваемый нижний колонтитул по умолчанию отображается над нижним колонтитулов {% data variables.product.prodname_dotcom %} нижнего колонтитула{% ifversion ghes %}, для всех пользователей и на всех страницах {% data variables.location.product_location_enterprise %}{% elsif ghec %} для всех пользователей и участников совместной работы на всех страницах репозитория и организации для репозиториев и организаций, принадлежащих к предприятию{% endif %}.'

    test('reconstructs the scrambled data/ifversion/elsif/endif structure', () => {
      expect(fix(broken, 'ru')).toBe(fixed)
      expect(fix(fixed, 'ru')).toBe(fixed)
    })

    test('renders the enterprise-cloud branch on ghec', async () => {
      const output = await render(fix(broken, 'ru'), 'enterprise-cloud@latest')
      expect(output).toContain('GitHub нижнего колонтитула для всех пользователей')
    })

    test('renders the ghes branch on ghes', async () => {
      const output = await render(fix(broken, 'ru'), ghesVersion)
      expect(output).toContain('GitHub нижнего колонтитула, для всех пользователей')
    })
  })

  describe('ja: repository-roles-for-an-organization.md missing assign keyword', () => {
    test('restores the dropped `assign` keyword before roleColumns', () => {
      const broken = '{%- roleColumns = "read,triage,write,maintain,admin" | split: "," -%}'
      const fixed = '{%- assign roleColumns = "read,triage,write,maintain,admin" | split: "," -%}'
      expect(fix(broken, 'ja')).toBe(fixed)
      expect(fix(fixed, 'ja')).toBe(fixed)
    })
  })

  describe('pt: repository-roles-for-an-organization.md translated assign keyword', () => {
    test('translates `atribuir` (assign) back to `assign`, with and without a trim dash', () => {
      expect(fix('{% atribuir roleColumns = X %}', 'pt')).toBe('{% assign roleColumns = X %}')
      expect(fix('{%- atribuir roleColumns = X -%}', 'pt')).toBe('{%- assign roleColumns = X -%}')
      expect(fix('{% assign roleColumns = X %}', 'pt')).toBe('{% assign roleColumns = X %}')
    })
  })

  describe('zh: repository-roles-for-an-organization.md translated assign keyword', () => {
    test('translates `分配` (assign) back to `assign`, with and without a trim dash', () => {
      expect(fix('{% 分配 roleColumns = X %}', 'zh')).toBe('{% assign roleColumns = X %}')
      expect(fix('{%- 分配 roleColumns = X -%}', 'zh')).toBe('{%- assign roleColumns = X -%}')
      expect(fix('{% assign roleColumns = X %}', 'zh')).toBe('{% assign roleColumns = X %}')
    })
  })

  describe('ru: repository-roles-for-an-organization.md per-file fix', () => {
    test('reconstructs the mangled tag opener, translated `assign` keyword, and misplaced quote', () => {
      const broken =
        '{%. Назначение roleColumns = "read,triage,write,maintain", admin" | split: "," -%}'
      const fixed = '{%- assign roleColumns = "read,triage,write,maintain,admin" | split: "," -%}'
      expect(fix(broken, 'ru')).toBe(fixed)
      expect(fix(fixed, 'ru')).toBe(fixed)
    })
  })

  describe('universal: strips legacy {% note/warning/tip/danger %} tags', () => {
    test('strips a simple flush-left {% note %} block', () => {
      const broken = '{% note %}\n\n**Note:** Some note text.\n\n{% endnote %}\n'
      expect(fix(broken, 'es')).toBe('**Note:** Some note text.\n')
    })

    test('strips {% warning %}, {% tip %}, and {% danger %} tags', () => {
      expect(fix('{% warning %}\nBe careful.\n{% endwarning %}', 'ja')).toBe('Be careful.')
      expect(fix('{% tip %}\nHelpful hint.\n{% endtip %}', 'de')).toBe('Helpful hint.')
      expect(fix('{% danger %}\nDangerous.\n{% enddanger %}', 'fr')).toBe('Dangerous.')
    })

    test('strips a {% note %} block indented inside a list item', () => {
      const broken = '- Item text.\n\n  {% note %}\n\n  Nested note text.\n\n  {% endnote %}\n'
      expect(fix(broken, 'pt')).toBe('- Item text.\n\n  Nested note text.\n')
    })

    test('leaves already-converted GFM alerts unchanged', () => {
      const correct = '> [!NOTE]\n> Already converted note.'
      expect(fix(correct, 'ko')).toBe(correct)
    })

    test('strips tags that share a line with other Liquid tags', () => {
      const broken = '{% ifversion fpt %} {% note %}\n\nText.\n\n{% endnote %} {% endif %}'
      expect(fix(broken, 'zh')).toBe('{% ifversion fpt %}\n\nText.\n\n{% endif %}')
    })

    test('leaves legacy tags inside fenced code blocks and inline code alone', () => {
      const example = '```\n{% note %}\nExample.\n{% endnote %}\n```\n'
      expect(fix(example, 'es')).toBe(example)
      expect(fix('Use `{% note %}` here.', 'es')).toBe('Use `{% note %}` here.')
    })
  })

  describe('universal: strips leftover CAT-tool <cN> placeholder tags', () => {
    test('strips paired <c0>...</c0> tags around text', () => {
      expect(fix('Use the <c0>Create an issue</c0> endpoint.', 'es')).toBe(
        'Use the Create an issue endpoint.',
      )
    })

    test('strips self-closing <c0/> and unmatched closing tags', () => {
      expect(fix('See the note.<c0/> More text.</c1>', 'ja')).toBe('See the note. More text.')
    })

    test('strips nested and numbered <cN> tags', () => {
      expect(
        fix(
          '<c1>repositorio especificado octocat/Spoon-Knife<c3>.<c4> Reemplace `REPO-NAME`',
          'es',
        ),
      ).toBe('repositorio especificado octocat/Spoon-Knife. Reemplace `REPO-NAME`')
    })

    test('leaves content without <cN> tags unchanged', () => {
      const correct = 'Use the Create an issue endpoint.'
      expect(fix(correct, 'es')).toBe(correct)
    })
  })

  describe('ja: github-token-scope-descriptions.md per-file fix', () => {
    test('restores the missing endif in the security-events row', () => {
      const broken =
        '「シークレット スキャン アラート」のリポジトリのアクセス許可を参照してください。 |'
      const fixed =
        '「シークレット スキャン アラート」のリポジトリのアクセス許可を参照してください。{% endif %} |'
      const ctx = {
        code: 'ja',
        relativePath: 'data/reusables/actions/github-token-scope-descriptions.md',
        skipOrphanStripping: true,
      }
      expect(correctTranslatedContentStrings(broken, '', ctx)).toBe(fixed)
      expect(correctTranslatedContentStrings(fixed, '', ctx)).toBe(fixed)
    })

    test('restores the missing endif when scoped by dottedPath', () => {
      const broken =
        '「シークレット スキャン アラート」のリポジトリのアクセス許可を参照してください。 |'
      const fixed =
        '「シークレット スキャン アラート」のリポジトリのアクセス許可を参照してください。{% endif %} |'
      const ctx = {
        code: 'ja',
        dottedPath: 'reusables.actions.github-token-scope-descriptions',
        skipOrphanStripping: true,
      }
      expect(correctTranslatedContentStrings(broken, '', ctx)).toBe(fixed)
      expect(correctTranslatedContentStrings(fixed, '', ctx)).toBe(fixed)
    })

    test('does not affect the same text in other files', () => {
      const other =
        '「シークレット スキャン アラート」のリポジトリのアクセス許可を参照してください。 |'
      expect(fix(other, 'ja')).toBe(other)
    })
  })

  describe('ko: troubleshooting-jekyll-build-errors-for-github-pages-sites.md per-file fix', () => {
    const broken =
      '예를 들어 `{{ page.title }`{% endraw %} 대신 {% raw %}`{{ page.title }}`인 경우입니다.'
    const fixed =
      '예를 들어 {% raw %}`{{ page.title }`{% endraw %} 대신 {% raw %}`{{ page.title }}`{% endraw %}인 경우입니다.'

    test('restores the swapped raw/endraw pair around the example code span', () => {
      expect(fix(broken, 'ko')).toBe(fixed)
      expect(fix(fixed, 'ko')).toBe(fixed)
    })

    test('does not touch already-correct input', () => {
      expect(fix(fixed, 'ko')).toBe(fixed)
    })
  })

  describe('enforcing-repository-management-policies-in-your-enterprise.md per-file fixes', () => {
    test('es: closes the second scoped ifversion/elsif conditional', () => {
      const broken =
        '1. En "Repositorio {% ifversion ghec %}invitaciones a colaboradores externos{% elsif ghes %}", seleccione el menú desplegable y haga clic en una opción.'
      const fixed =
        '1. En "Repositorio {% ifversion ghec %}invitaciones a colaboradores externos{% elsif ghes %}invitaciones{% endif %}", seleccione el menú desplegable y haga clic en una opción.'
      expect(fix(broken, 'es')).toBe(fixed)
      expect(fix(fixed, 'es')).toBe(fixed)
    })

    test('es: closes the first scoped ifversion/elsif conditional', () => {
      const broken =
        '1. En "Repositorio {% ifversion ghec %}invitaciones de colaboradores externos{% elsif ghes %}", revise la información sobre cómo cambiar la configuración. {% data reusables.enterprise-accounts.view-current-policy-config-orgs %}'
      const fixed =
        '1. En "Repositorio {% ifversion ghec %}invitaciones de colaboradores externos{% elsif ghes %}invitaciones{% endif %}", revise la información sobre cómo cambiar la configuración. {% data reusables.enterprise-accounts.view-current-policy-config-orgs %}'
      expect(fix(broken, 'es')).toBe(fixed)
      expect(fix(fixed, 'es')).toBe(fixed)
    })

    test('ko: reconstructs the scrambled first bullet to match the second', () => {
      const broken =
        '1. "리포지토리 외부 협력자 초대{% ifversion ghec %}에서 설정 변경에 대한 정보를 검토합니다{% elsif ghes %}." {% data reusables.enterprise-accounts.view-current-policy-config-orgs %}'
      const fixed =
        '1. "리포지토리{% ifversion ghec %} 외부 협력자{% elsif ghes %} 초대{% endif %}"에서 설정 변경에 대한 정보를 검토합니다. {% data reusables.enterprise-accounts.view-current-policy-config-orgs %}'
      expect(fix(broken, 'ko')).toBe(fixed)
      expect(fix(fixed, 'ko')).toBe(fixed)
    })

    test('de: closes the second scoped ifversion/elsif conditional', () => {
      const broken =
        '1. Wählen Sie unter "Repository {% ifversion ghec %}Einladungen für externe Mitarbeiter{% elsif ghes %}" das Dropdown-Menü aus und wählen Sie eine Richtlinie.'
      const fixed =
        '1. Wählen Sie unter "Repository {% ifversion ghec %}Einladungen für externe Mitarbeiter{% elsif ghes %}Einladungen{% endif %}" das Dropdown-Menü aus und wählen Sie eine Richtlinie.'
      expect(fix(broken, 'de')).toBe(fixed)
      expect(fix(fixed, 'de')).toBe(fixed)
    })

    test('de: closes the dropped ifversion/else conditional in the intro paragraph', () => {
      const broken =
        '{% ifversion ghec %}Wenn Ihr Unternehmen {% data variables.product.prodname_emus %} verwendet, können Sie ebenfalls verhindern, dass Benutzer Repositorys erstellen, die ihren Benutzerkonten gehören. '
      const fixed =
        '{% ifversion ghec %}Wenn Ihr Unternehmen {% data variables.product.prodname_emus %} verwendet, können Sie{% endif %} ebenfalls verhindern, dass Benutzer Repositorys erstellen, die ihren Benutzerkonten gehören. '
      expect(fix(broken, 'de')).toBe(fixed)
      expect(fix(fixed, 'de')).toBe(fixed)
    })

    test('pt: closes the dropped ifversion/else conditional in the intro paragraph', () => {
      const broken =
        '{% ifversion ghec %}Se sua empresa usar {% data variables.product.prodname_emus %}, você{% else %} também poderá impedir os usuários de criarem repositórios de propriedade de suas contas de usuário.'
      const fixed =
        '{% ifversion ghec %}Se sua empresa usar {% data variables.product.prodname_emus %}, você{% else %}Você{% endif %} também poderá impedir os usuários de criarem repositórios de propriedade de suas contas de usuário.'
      expect(fix(broken, 'pt')).toBe(fixed)
      expect(fix(fixed, 'pt')).toBe(fixed)
    })
  })

  describe('transferring-ownership-of-a-github-app.md per-file fixes', () => {
    test('es: restores the dropped ifversion opener before the quoted UI label', () => {
      const broken =
        'En "Nombre de usuario, empresa u organización del nuevo propietario de {% data variables.product.prodname_dotcom %} {% else %}nombre de usuario u organización",{% endif %}, escriba'
      const fixed =
        'En "{% ifversion fpt or enterprise-apps-public-beta %}Nombre de usuario, empresa u organización del nuevo propietario de {% data variables.product.prodname_dotcom %}",{% else %}nombre de usuario u organización",{% endif %}, escriba'
      expect(fix(broken, 'es')).toBe(fixed)
      expect(fix(fixed, 'es')).toBe(fixed)
    })

    test('pt: moves the misplaced ifversion opener back before the quoted UI label', () => {
      const broken =
        '1. Em "Nome de usuário, organização ou nome da empresa {% else %}nome de usuário ou nome da organização do {% data variables.product.prodname_dotcom %} {% ifversion fpt or enterprise-apps-public-beta %} do novo proprietário",{% endif %} digite o nome da conta para a qual você deseja transferir o {% data variables.product.prodname_github_app %}.'
      const fixed =
        '1. Em "{% ifversion fpt or enterprise-apps-public-beta %}Nome de usuário, organização ou nome da empresa{% else %}nome de usuário ou nome da organização{% endif %} do {% data variables.product.prodname_dotcom %} do novo proprietário", digite o nome da conta para a qual você deseja transferir o {% data variables.product.prodname_github_app %}.'
      expect(fix(broken, 'pt')).toBe(fixed)
      expect(fix(fixed, 'pt')).toBe(fixed)
    })
  })

  describe('change-retention-period-for-artifacts-logs.md per-file fixes', () => {
    test('zh: closes the dropped ifversion/else conditional', () => {
      const broken =
        '{% ifversion ghes %}在“检查、工作流运行、状态、工件、日志和缓存设置”部分的 **检查、工作流运行、状态、工件和日志保留** 下，输入一个新值。'
      const fixed =
        '{% ifversion ghes %}在“检查、工作流运行、状态、工件、日志和缓存设置”部分的{% else %}在{% endif %} **检查、工作流运行、状态、工件和日志保留** 下，输入一个新值。'
      expect(fix(broken, 'zh')).toBe(fixed)
      expect(fix(fixed, 'zh')).toBe(fixed)
    })

    test('ko: closes the dropped ifversion/else conditional (second corruption variant)', () => {
      const broken =
        '1. {% ifversion ghes %}"검사, 워크플로 실행, 상태, 아티팩트, 로그 및 캐시 설정" 섹션에서 **검사, 워크플로 실행, 상태, 아티팩트 및 로그 보존** 아래에 새 값을 입력합니다.'
      const fixed =
        '1. {% ifversion ghes %}"검사, 워크플로 실행, 상태, 아티팩트, 로그 및 캐시 설정" 섹션에서{% else %}{% endif %} **검사, 워크플로 실행, 상태, 아티팩트 및 로그 보존** 아래에 새 값을 입력합니다.'
      expect(fix(broken, 'ko')).toBe(fixed)
      expect(fix(fixed, 'ko')).toBe(fixed)
    })
  })

  describe('enabling-or-disabling-github-codespaces-for-your-organization.md per-file fix', () => {
    test('es: reorders the scrambled ifversion/endif tags around "privados e internos"', () => {
      const broken =
        'Puede habilitar {% data variables.product.prodname_github_codespaces %} para los repositorios internos y {% endif %}privados {% ifversion ghec %}de la organización.'
      const fixed =
        'Puede habilitar {% data variables.product.prodname_github_codespaces %} para los repositorios privados {% ifversion ghec %}e internos {% endif %}de la organización.'
      expect(fix(broken, 'es')).toBe(fixed)
      expect(fix(fixed, 'es')).toBe(fixed)
    })
  })

  describe('data/reusables/apps/generate-installation-access-token.md per-file fix', () => {
    test('es: appends the dropped endif after the enterprise scoping sentence', () => {
      const broken =
        'Solo tienen acceso a los permisos de empresa que se les han concedido y siempre reciben todos esos permisos.\nLa respuesta incluirá un token.'
      const fixed =
        'Solo tienen acceso a los permisos de empresa que se les han concedido y siempre reciben todos esos permisos.{% endif %}\nLa respuesta incluirá un token.'
      expect(fix(broken, 'es')).toBe(fixed)
      expect(fix(fixed, 'es')).toBe(fixed)
    })
  })

  describe('about-creating-github-apps.md per-file fix', () => {
    test('pt: restores the dropped ifversion/endif around "empresa,"', () => {
      const broken =
        'Para usar seu {% data variables.product.prodname_github_app %}, você precisa instalá-lo em sua conta corporativa, {% ifversion enterprise-installed-apps %}organização ou conta pessoal.'
      const fixed =
        'Para usar seu {% data variables.product.prodname_github_app %}, você precisa instalá-lo na sua {% ifversion enterprise-installed-apps %}empresa, {% endif %}organização ou conta pessoal.'
      expect(fix(broken, 'pt')).toBe(fixed)
      expect(fix(fixed, 'pt')).toBe(fixed)
    })
  })

  describe('data/reusables/package_registry/public-or-private-packages.md per-file fix', () => {
    test('ko: reorders the scrambled ifversion/else/endif fragment', () => {
      const broken =
        '퍼블릭 리포지토리(퍼블릭 패키지)에 패키지를 게시하여 {% else %}엔터프라이즈의 모든 사용자{% endif %}{% ifversion fpt or ghec %} 모두{% data variables.product.prodname_dotcom %}과(와) 공유하거나 프라이빗 리포지토리의 패키지(프라이빗 패키지)를 게시하여 협력자 또는 조직과 공유할 수 있습니다.'
      const fixed =
        '퍼블릭 리포지토리(퍼블릭 패키지)에 패키지를 게시하여 {% ifversion fpt or ghec %}모두 {% data variables.product.prodname_dotcom %}과(와){% else %}엔터프라이즈의 모든 사용자와{% endif %} 공유하거나 프라이빗 리포지토리의 패키지(프라이빗 패키지)를 게시하여 협력자 또는 조직과 공유할 수 있습니다.'
      expect(fix(broken, 'ko')).toBe(fixed)
      expect(fix(fixed, 'ko')).toBe(fixed)
    })
  })

  describe('securely-using-pull_request_target.md per-file fix', () => {
    const context = {
      relativePath: 'actions/reference/security/securely-using-pull_request_target.md',
      skipOrphanStripping: true,
    }

    test('swaps a reordered endif/ifversion default-pull-req-target-policy pair back into order', () => {
      const broken =
        'you can opt out of the {% endif %}default event policy and {% ifversion default-pull-req-target-policy %}`actions/checkout` protection.'
      const fixed =
        'you can opt out of the {% ifversion default-pull-req-target-policy %}default event policy and {% endif %}`actions/checkout` protection.'
      for (const code of ['es', 'pt', 'fr', 'ko', 'de']) {
        expect(correctTranslatedContentStrings(broken, '', { ...context, code })).toBe(fixed)
        expect(correctTranslatedContentStrings(fixed, '', { ...context, code })).toBe(fixed)
      }
    })

    test('does not touch the same feature in other files', () => {
      const untouched =
        '{% ifversion ghec %}foo{% endif %} bar {% ifversion default-pull-req-target-policy %}baz{% endif %}'
      expect(fix(untouched, 'es')).toBe(untouched)
    })
  })

  describe('connecting-to-your-code-locally.md per-file fix', () => {
    test('es: restores the dropped endif after the Sign in step', () => {
      const broken =
        '{% ifversion fpt or ghec %}{% data variables.product.prodname_dotcom_the_website %}****{% else %}.{% data variables.product.prodname_enterprise %}'
      const fixed =
        '{% ifversion fpt or ghec %}{% data variables.product.prodname_dotcom_the_website %}****{% else %}{% data variables.product.prodname_enterprise %}{% endif %}.'
      expect(fix(broken, 'es')).toBe(fixed)
      expect(fix(fixed, 'es')).toBe(fixed)
    })
  })

  describe('copilot-feature-matrix.md per-file fix', () => {
    test('ja: swaps the reordered endif/if ideEntry.versionType pair back into order', () => {
      const broken =
        '次の表は、{% endif %}IDE の{% if ideEntry.versionType == "extension" %}{% data variables.copilot.copilot_extension %}の最新バージョンで'
      const fixed =
        '次の表は、IDE の{% if ideEntry.versionType == "extension" %}{% data variables.copilot.copilot_extension %}{% endif %}の最新バージョンで'
      expect(fix(broken, 'ja')).toBe(fixed)
      expect(fix(fixed, 'ja')).toBe(fixed)
    })

    test('pt: swaps the reordered endif/if ideEntry.versionType pair back into order', () => {
      const broken =
        'suporte em versões recentes do {% endif %}{% if ideEntry.versionType == "extension" %}{% data variables.copilot.copilot_extension %} IDE.'
      const fixed =
        'suporte em versões recentes do {% if ideEntry.versionType == "extension" %}{% data variables.copilot.copilot_extension %}{% endif %} IDE.'
      expect(fix(broken, 'pt')).toBe(fixed)
      expect(fix(fixed, 'pt')).toBe(fixed)
    })
  })

  describe('data/reusables/repositories/repository-branches.md per-file fix', () => {
    test('fr: moves the misplaced endif after the elsif branch it should close', () => {
      const broken =
        '1. Dans la{% ifversion fpt or ghec %} section « Code, planification et automatisation{% endif %} »{% elsif ghes %} de la barre latérale, cliquez sur **Branches**.'
      const fixed =
        '1. Dans la{% ifversion fpt or ghec %} section « Code, planification et automatisation »{% elsif ghes %}{% endif %} de la barre latérale, cliquez sur **Branches**.'
      expect(fix(broken, 'fr')).toBe(fixed)
      expect(fix(fixed, 'fr')).toBe(fixed)
    })
  })

  describe('zh: filtering-and-searching-issues-and-pull-requests.md per-file fix', () => {
    test('restores the endif dropped before endwebui', () => {
      const broken =
        '你可以使用圆括号嵌套筛选器，最多可达五层深度。{% ifversion ghes < 3.18 %} 目前无法在括号中包含`repo`、`org`或`user`限定符。\n\n{% endwebui %}'
      const fixed =
        '你可以使用圆括号嵌套筛选器，最多可达五层深度。{% ifversion ghes < 3.18 %} 目前无法在括号中包含`repo`、`org`或`user`限定符。{% endif %}\n\n{% endwebui %}'
      expect(fix(broken, 'zh')).toBe(fixed)
      expect(fix(fixed, 'zh')).toBe(fixed)
    })
  })

  describe('ko: pull-request-alert-metrics.md per-file fix', () => {
    test('moves the ifversion opener back before its content', () => {
      const broken =
        '{% data variables.copilot.copilot_autofix_short %} 제안{% endif %} 사용 여부에 따라 수정된 경고 수 {% ifversion code-scanning-autofix %}, 해결되지 않은 상태로 병합된 수'
      const fixed =
        '{% ifversion code-scanning-autofix %} {% data variables.copilot.copilot_autofix_short %} 제안 사용 여부에 따라{% endif %} 수정된 경고 수, 해결되지 않은 상태로 병합된 수'
      expect(fix(broken, 'ko')).toBe(fixed)
      expect(fix(fixed, 'ko')).toBe(fixed)
    })
  })

  describe('es: dependabot-custom-auto-triage-rules.md per-file fix', () => {
    const context = {
      relativePath: 'data/reusables/gated-features/dependabot-custom-auto-triage-rules.md',
      code: 'es',
    }

    test('restores the duplicated ifversion opener to elsif ghec', () => {
      const broken =
        '{%- ifversion fpt %} {% data variables.dependabot.custom_rules_caps %} para {% data variables.product.prodname_dependabot_alerts %} están disponibles en repositorios públicos y en cualquier repositorio propiedad de una organización en {% data variables.product.prodname_team %} con [{% data variables.product.prodname_GH_code_security %}](/get-started/learning-about-github/about-github-advanced-security) habilitado.\n\n{%- ifversion fpt %} {% data variables.dependabot.custom_rules_caps %} para {% data variables.product.prodname_dependabot_alerts %} están disponibles en repositorios públicos y en cualquier repositorio propiedad de una organización en {% data variables.product.prodname_team %} o {% data variables.product.prodname_enterprise %} con [{% data variables.product.prodname_GH_code_security %}](/get-started/learning-about-github/about-github-advanced-security) habilitado.\n\n{%- elsif ghes %} {% data variables.dependabot.custom_rules_caps %} para {% data variables.product.prodname_dependabot_alerts %} están disponibles para los repositorios propiedad de la organización con [{% data variables.product.prodname_GH_code_security %}](/get-started/learning-about-github/about-github-advanced-security) habilitado.\n\n{% endif %}'
      const fixed =
        '{%- ifversion fpt %} {% data variables.dependabot.custom_rules_caps %} para {% data variables.product.prodname_dependabot_alerts %} están disponibles en repositorios públicos y en cualquier repositorio propiedad de una organización en {% data variables.product.prodname_team %} con [{% data variables.product.prodname_GH_code_security %}](/get-started/learning-about-github/about-github-advanced-security) habilitado.\n\n{%- elsif ghec %} {% data variables.dependabot.custom_rules_caps %} para {% data variables.product.prodname_dependabot_alerts %} están disponibles en repositorios públicos y en cualquier repositorio propiedad de una organización en {% data variables.product.prodname_team %} o {% data variables.product.prodname_enterprise %} con [{% data variables.product.prodname_GH_code_security %}](/get-started/learning-about-github/about-github-advanced-security) habilitado.\n\n{%- elsif ghes %} {% data variables.dependabot.custom_rules_caps %} para {% data variables.product.prodname_dependabot_alerts %} están disponibles para los repositorios propiedad de la organización con [{% data variables.product.prodname_GH_code_security %}](/get-started/learning-about-github/about-github-advanced-security) habilitado.\n\n{% endif %}'
      expect(correctTranslatedContentStrings(broken, '', context)).toBe(fixed)
      expect(correctTranslatedContentStrings(fixed, '', context)).toBe(fixed)
    })

    test('does not touch other languages or other files', () => {
      const broken =
        '{%- ifversion fpt %} {% data variables.dependabot.custom_rules_caps %} para {% data variables.product.prodname_dependabot_alerts %} están disponibles en repositorios públicos y en cualquier repositorio propiedad de una organización en {% data variables.product.prodname_team %} con [{% data variables.product.prodname_GH_code_security %}](/get-started/learning-about-github/about-github-advanced-security) habilitado.\n\n{%- ifversion fpt %} {% data variables.dependabot.custom_rules_caps %} para {% data variables.product.prodname_dependabot_alerts %} están disponibles en repositorios públicos y en cualquier repositorio propiedad de una organización en {% data variables.product.prodname_team %} o '
      expect(correctTranslatedContentStrings(broken, '', { ...context, code: 'pt' })).toBe(broken)
      expect(
        correctTranslatedContentStrings(broken, '', { ...context, relativePath: 'other.md' }),
      ).toBe(broken)
    })
  })

  describe('es: service-container-host-runner.md per-file fix', () => {
    const context = {
      relativePath: 'data/reusables/actions/service-container-host-runner.md',
      code: 'es',
    }

    test('restores the dropped endif before the runner mention', () => {
      const broken =
        'En el ejemplo se usa el ejecutor hospedado en {% data variables.product.prodname_dotcom %} `ubuntu-latest` {% ifversion not ghes %} como host de Docker.'
      const fixed =
        'En el ejemplo se usa el ejecutor hospedado en {% data variables.product.prodname_dotcom %} `ubuntu-latest` {% ifversion not ghes %} {%- endif %} como host de Docker.'
      expect(correctTranslatedContentStrings(broken, '', context)).toBe(fixed)
      expect(correctTranslatedContentStrings(fixed, '', context)).toBe(fixed)
    })

    test('does not touch other languages or other files', () => {
      const broken =
        'En el ejemplo se usa el ejecutor hospedado en {% data variables.product.prodname_dotcom %} `ubuntu-latest` {% ifversion not ghes %} como host de Docker.'
      expect(correctTranslatedContentStrings(broken, '', { ...context, code: 'pt' })).toBe(broken)
      expect(
        correctTranslatedContentStrings(broken, '', { ...context, relativePath: 'other.md' }),
      ).toBe(broken)
    })
  })

  describe('octicon with French guillemets', () => {
    test('fr: trims padding left by « check » after quote normalization', () => {
      expect(fix('{% octicon « check » aria-label="Included » %}', 'fr')).toBe(
        '{% octicon "check" aria-label="Included" %}',
      )
      expect(fix('{% octicon « x » aria-label="Non inclus" %}', 'fr')).toBe(
        '{% octicon "x" aria-label="Non inclus" %}',
      )
    })

    test('fr: leaves a correct octicon unchanged', () => {
      const ok = '{% octicon "check" aria-label="Included" %}'
      expect(fix(ok, 'fr')).toBe(ok)
    })

    test('leaves padded values on other attributes unchanged', () => {
      const custom = '{% octicon "x" data-aria-label=" a " myclass=" b " title=" c " %}'
      expect(fix(custom, 'fr')).toBe(custom)
    })

    test('leaves whitespace-only attribute values unchanged', () => {
      const blank = '{% octicon "x" class=" " width="64" aria-label="Supported" %}'
      expect(fix(blank, 'fr')).toBe(blank)
    })
  })

  describe('data keyword glued to variables or reusables', () => {
    test('es: {% datos.variables. and a stray word between datos and variables', () => {
      expect(fix('{% datos.variables.product.company_short %}', 'es')).toBe(
        '{% data variables.product.company_short %}',
      )
      expect(fix('un {% datos existente variables.copilot.x %} de su', 'es')).toBe(
        'un {% data variables.copilot.x %} de su',
      )
      const ok = '{% data variables.product.company_short %}'
      expect(fix(ok, 'es')).toBe(ok)
    })

    test('zh: {% data变量. becomes {% data variables.', () => {
      expect(fix('{% data变量.dependabot.github_presets %} 是规则', 'zh')).toBe(
        '{% data variables.dependabot.github_presets %} 是规则',
      )
      const ok = '{% data variables.dependabot.github_presets %}'
      expect(fix(ok, 'zh')).toBe(ok)
    })

    test('zh: space-separated data变量 restores the dot', () => {
      expect(fix('{% data变量 dependabot.github_presets %} 是规则', 'zh')).toBe(
        '{% data variables.dependabot.github_presets %} 是规则',
      )
      expect(
        fix(
          '{% data变量 dependabot.github_presets %} 是规则',
          'zh',
          '{% data variables.dependabot.github_presets %} are rules',
        ),
      ).toBe('{% data variables.dependabot.github_presets %} 是规则')
    })

    test('zh: space-separated data变量 with only whitespace-control data tags', () => {
      expect(
        fix(
          '{%- data变量 dependabot.github_presets %} 是规则',
          'zh',
          '{%- data variables.dependabot.github_presets %} are rules',
        ),
      ).toBe('{%- data variables.dependabot.github_presets %} 是规则')
    })
  })

  describe('octicon missing space before quoted name', () => {
    test('restores the space, including after curly-quote normalization', () => {
      expect(fix('{% octicon“kebab-horizontal” aria-label=“图标” %}', 'zh')).toBe(
        '{% octicon "kebab-horizontal" aria-label="图标" %}',
      )
      expect(fix('{% octicon"pulse" aria-hidden="true" %}', 'ja')).toBe(
        '{% octicon "pulse" aria-hidden="true" %}',
      )
    })

    test('leaves a correct octicon unchanged', () => {
      const ok = '{% octicon "pulse" aria-hidden="true" %}'
      expect(fix(ok, 'ja')).toBe(ok)
    })
  })

  describe('Korean data keyword and tag names', () => {
    test('fixes {%- dada and translated eclipse and desktop tags', () => {
      expect(fix('{%- dada variables.product.prodname_actions %}', 'ko')).toBe(
        '{%- data variables.product.prodname_actions %}',
      )
      expect(fix('{% 이클립스 %}x{% endeclipse %}', 'ko')).toBe('{% eclipse %}x{% endeclipse %}')
      expect(fix('{%- 데스크톱 %}x{% enddesktop %}', 'ko')).toBe('{%- desktop %}x{% enddesktop %}')
      const ok = '{% data variables.product.prodname_actions %}'
      expect(fix(ok, 'ko')).toBe(ok)
    })
  })

  describe('tags reordered relative to English', () => {
    test('keeps data tags that a translation reorders', () => {
      const english =
        'With {% data variables.product.github %}, use {% data variables.product.prodname_ghe_server %}.'
      const ja =
        '{% data variables.product.prodname_ghe_server %}は{% data variables.product.github %}です'
      expect(fix(ja, 'ja', english)).toBe(ja)
    })

    test('still replaces an unknown data argument with the English one at that index', () => {
      const english =
        'With {% data variables.product.github %}, use {% data variables.product.prodname_ghe_server %}.'
      expect(
        fix(
          '{% data variables.produit.github %}と{% data variables.product.prodname_ghe_server %}',
          'fr',
          english,
        ),
      ).toBe(
        '{% data variables.product.github %}と{% data variables.product.prodname_ghe_server %}',
      )
    })

    test('keeps reordered octicons and replaces unknown octicon names', () => {
      const english = '{% octicon "check" aria-hidden="true" %} and {% octicon "x" %}'
      const swapped = '{% octicon "x" %}と{% octicon "check" aria-hidden="true" %}'
      expect(fix(swapped, 'ja', english)).toBe(swapped)
      expect(fix('{% octicon "foo" aria-hidden="true" %}と{% octicon "x" %}', 'ja', english)).toBe(
        '{% octicon "check" aria-hidden="true" %}と{% octicon "x" %}',
      )
    })

    test('keeps reordered indented_data_reference tags', () => {
      const english = [
        '{% indented_data_reference reusables.foo.one spaces=3 %}',
        '{% indented_data_reference reusables.foo.two spaces=3 %}',
      ].join('\n')
      const swapped = [
        '{% indented_data_reference reusables.foo.two spaces=3 %}',
        '{% indented_data_reference reusables.foo.one spaces=3 %}',
      ].join('\n')
      expect(fix(swapped, 'ja', english)).toBe(swapped)
    })

    test('fills a garbled data argument with the unused English one when tags are reordered', () => {
      const english =
        'With {% data variables.product.github %}, use {% data variables.product.prodname_ghe_server %}.'
      expect(
        fix(
          '{% data variables.product.prodname_ghe_server %}と{% data variables.produit.github %}',
          'ja',
          english,
        ),
      ).toBe(
        '{% data variables.product.prodname_ghe_server %}と{% data variables.product.github %}',
      )
    })

    test('replaces excess duplicate data arguments with the missing English one', () => {
      const english =
        'With {% data variables.product.github %}, use {% data variables.product.prodname_ghe_server %}.'
      expect(
        fix(
          '{% data variables.product.prodname_ghe_server %}と{% data variables.product.prodname_ghe_server %}',
          'ja',
          english,
        ),
      ).toBe(
        '{% data variables.product.prodname_ghe_server %}と{% data variables.product.github %}',
      )
    })

    test('fills unknown and excess octicon names with the unused English ones', () => {
      const english = '{% octicon "check" aria-hidden="true" %} and {% octicon "x" %}'
      expect(fix('{% octicon "x" %}と{% octicon "foo" aria-hidden="true" %}', 'ja', english)).toBe(
        '{% octicon "x" %}と{% octicon "check" aria-hidden="true" %}',
      )
      expect(fix('{% octicon "x" %}と{% octicon "x" aria-hidden="true" %}', 'ja', english)).toBe(
        '{% octicon "x" %}と{% octicon "check" aria-hidden="true" %}',
      )
    })

    test('fills unknown and excess indented_data_reference arguments with the unused English ones', () => {
      const english = [
        '{% indented_data_reference reusables.foo.one spaces=3 %}',
        '{% indented_data_reference reusables.foo.two spaces=3 %}',
      ].join('\n')
      const expected = [
        '{% indented_data_reference reusables.foo.two spaces=3 %}',
        '{% indented_data_reference reusables.foo.one spaces=3 %}',
      ].join('\n')
      const garbled = [
        '{% indented_data_reference reusables.foo.two spaces=3 %}',
        '{% indented_data_reference reusables.fou.one spaces=3 %}',
      ].join('\n')
      const duplicated = [
        '{% indented_data_reference reusables.foo.two spaces=3 %}',
        '{% indented_data_reference reusables.foo.two spaces=3 %}',
      ].join('\n')
      expect(fix(garbled, 'ja', english)).toBe(expected)
      expect(fix(duplicated, 'ja', english)).toBe(expected)
    })
  })

  describe('Chinese glued 数据reusables and Russian alert tags', () => {
    test('fixes {% 数据reusables. and leaves valid input unchanged', () => {
      expect(fix('{% 数据reusables.apps.optional_feature_activation %}', 'zh')).toBe(
        '{% data reusables.apps.optional_feature_activation %}',
      )
      const ok = '{% data reusables.apps.optional_feature_activation %}'
      expect(fix(ok, 'zh')).toBe(ok)
    })

    test('fixes translated Russian warning tags (legacy alerts are stripped like other languages)', () => {
      expect(fix('{% предупреждение %}\nx\n{% конец предупреждения %}', 'ru')).toBe('x')
      expect(fix('{% warning %}\nx\n{% endwarning %}', 'ru')).toBe('x')
    })
  })

  describe('translated data label before an untranslated dotted path', () => {
    test.each([
      ['zh', '{% 数据重用.profile.access_org %}', '{% data reusables.profile.access_org %}'],
      ['zh', '{%- 数据重用.profile.access_org -%}', '{%- data reusables.profile.access_org -%}'],
      ['ja', '{% データ 使い回し.user.dev-settings %}', '{% data reusables.user.dev-settings %}'],
      ['ko', '{% 데이터 재사용가능한.a.b-c %}', '{% data reusables.a.b-c %}'],
      ['ru', '{% переменных данных.product.name %}', '{% data variables.product.name %}'],
    ])('fixes %s: %s', (code, before, after) => {
      expect(fix(`a ${before} b`, code)).toBe(`a ${after} b`)
    })

    test('leaves already-correct tags unchanged', () => {
      const ok = '{% data reusables.profile.access_org %} {% data variables.product.name %}'
      for (const code of ['zh', 'ja', 'ko', 'ru']) expect(fix(ok, code)).toBe(ok)
    })
  })

  describe('stray underscore, localized decimal, and "nicht" in conditionals', () => {
    test.each([
      ['ru', '{% endif _ %}', '{% endif %}'],
      ['ru', '{% else _%}', '{% else %}'],
      ['ja', '{% ifversion ghes = 3,9 %}', '{% ifversion ghes = 3.9 %}'],
      ['fr', '{% elsif ghes > 3,18 %}', '{% elsif ghes > 3.18 %}'],
      ['de', '{% ifversion nicht ghes %}', '{% ifversion not ghes %}'],
      [
        'de',
        '{% data variables.release-phases. public_preview %}',
        '{% data variables.release-phases.public_preview %}',
      ],
    ])('fixes %s: %s', (code, before, after) => {
      expect(fix(`a ${before} b`, code)).toBe(`a ${after} b`)
    })

    test('leaves already-correct tags unchanged', () => {
      const ok =
        '{% ifversion not ghes %}x{% else %}y{% endif %} {% ifversion ghes = 3.9 %}1,5{% endif %} {% data variables.release-phases.public_preview %}'
      for (const code of ['ru', 'ja', 'fr', 'de']) expect(fix(ok, code)).toBe(ok)
    })
  })

  describe('Liquid tags missing a space or with inflected Russian data', () => {
    test.each([
      ['ko', '{%ifversion fpt or ghec %}x{% endif %}', '{% ifversion fpt or ghec %}x{% endif %}'],
      ['fr', '{%ifversion ghec %}x{% endif %}', '{% ifversion ghec %}x{% endif %}'],
      ['ko', '{%-ifversion ghes %}x{%- endif %}', '{%- ifversion ghes %}x{%- endif %}'],
      ['ko', '{%data variables.product.github %}', '{% data variables.product.github %}'],
      ['ko', '{%data reusables.foo.bar %}', '{% data reusables.foo.bar %}'],
      ['ru', '{% переменными данных.product.github %}', '{% data variables.product.github %}'],
    ])('fixes %s: %s', (code, before, after) => {
      expect(fix(before, code)).toBe(after)
    })

    test('leaves already-correct tags unchanged', () => {
      const ok = '{% ifversion ghec %}{% data variables.product.github %}{% endif %}'
      for (const code of ['ko', 'ru']) expect(fix(ok, code)).toBe(ok)
    })
  })

  describe('Portuguese mangled endwarning', () => {
    test('rewrites "{% %} { %de aviso de% }" so the alert pair is stripped cleanly', () => {
      expect(fix('{% aviso %}x\n\n{% %} { %de aviso de% }\n\ny', 'pt')).toBe('x\n\ny')
    })

    test('leaves already-correct tags unchanged', () => {
      const ok = 'x {% data variables.product.github %}'
      expect(fix(ok, 'pt')).toBe(ok)
    })
  })

  describe('French translated endwarning', () => {
    test.each(['{% fin avertissement %}', '{%- fin avertissement -%}'])(
      'rewrites %s so the alert pair is stripped cleanly',
      (before) => {
        expect(fix(`{% avertissement %}x${before}`, 'fr')).toBe('x')
      },
    )

    test('leaves already-correct tags unchanged', () => {
      const ok = 'x {% data variables.product.github %}'
      expect(fix(ok, 'fr')).toBe(ok)
    })
  })

  describe('translated reusable names inside data tags', () => {
    const cases: Array<[string, string, string]> = [
      [
        'ru',
        '{% данных reusables.organizations.navigate-to-спонсирование %}',
        '{% data reusables.organizations.navigate-to-sponsoring %}',
      ],
      [
        'ru',
        '{% данных reusables.release-notes.2024-06-possible-frontend-5-minute-outage-во время горячего обновления %}',
        '{% data reusables.release-notes.2024-06-possible-frontend-5-minute-outage-during-hotpatch-upgrade %}',
      ],
      [
        'ko',
        '{% 데이터 재사용 가능 명령 줄.멀티 OS 터미널을 여세요 %}',
        '{% data reusables.command_line.open_the_multi_os_terminal %}',
      ],
      [
        'ko',
        '{% 데이터 재사용가능.copilot.프롬프트-파일-미리보기-노트 %}',
        '{% data reusables.copilot.prompt-files-preview-note %}',
      ],
      [
        'ko',
        '{% 데이터 재사용 가능.copilot.프롬프트-파일-추가-읽기 %}',
        '{% data reusables.copilot.prompt-files-further-reading %}',
      ],
      [
        'ko',
        '{%- 데이터 재사용 가능.copilot.프롬프트-파일-추가-읽기 %}',
        '{%- data reusables.copilot.prompt-files-further-reading %}',
      ],
      [
        'ko',
        '{% 데이터 재사용 가능한.copilot.코드-완성-가능-모델 %}',
        '{% data reusables.copilot.code-completion-available-models %}',
      ],
      [
        'ko',
        '{% 데이터 재사용 가능.copilot.코드-완성-가능-모델 %}',
        '{% data reusables.copilot.code-completion-available-models %}',
      ],
      [
        'ko',
        '{% 데이터 재사용 가능 항목.기업 계정.정책 탭 %}',
        '{% data reusables.enterprise-accounts.policies-tab %}',
      ],
      [
        'zh',
        '{% data reusables.command_line.打开多操作系统终端 %}',
        '{% data reusables.command_line.open_the_multi_os_terminal %}',
      ],
    ]
    test.each(cases)('[%s] %s', (code, bad, good) => {
      expect(fix(bad, code)).toBe(good)
      expect(fix(good, code)).toBe(good)
    })
  })

  describe('translated octicon names', () => {
    test('translates icon names back to English', () => {
      expect(fix('{% octicon "проверить" aria-label="Included" %}', 'ru')).toBe(
        '{% octicon "check" aria-label="Included" %}',
      )
      expect(fix('{%- octicon "треугольник вниз" %}', 'ru')).toBe('{%- octicon "triangle-down" %}')
      expect(fix('{% octicon "cartão de crédito" %}', 'pt')).toBe('{% octicon "credit-card" %}')
      expect(fix('{% octicon "歯車" %}', 'ja')).toBe('{% octicon "gear" %}')
      expect(fix('{% octicon "экран" aria-label="shield" %}', 'ru')).toBe(
        '{% octicon "shield" aria-label="shield" %}',
      )
      expect(fix('{% octicon "проверено" aria-hidden="true" %}', 'ru')).toBe(
        '{% octicon "verified" aria-hidden="true" %}',
      )
    })

    test('leaves English octicon names unchanged', () => {
      const good = '{% octicon "check" aria-label="Included" %}'
      expect(fix(good, 'ru')).toBe(good)
    })
  })

  describe('ru roleColumns assign with em dash trim hyphen', () => {
    test('restores assign, trim hyphen, and the role list quoting', () => {
      expect(
        fix(
          '{%— назначение roleColumns = "read,triage,moderate,write,maintain", admin" | split: "," -%}',
          'ru',
        ),
      ).toBe(
        '{%- assign roleColumns = "read,triage,moderate,write,maintain,admin" | split: "," -%}',
      )
    })

    test('leaves correct assign unchanged', () => {
      const good = '{%- assign roleColumns = "read,triage,write,maintain,admin" | split: "," -%}'
      expect(fix(good, 'ru')).toBe(good)
    })
  })

  describe('misspelled variables namespace in data tags', () => {
    test('restores variaables', () => {
      expect(fix('{% data variaables.product.prodname_pro %}', 'es')).toBe(
        '{% data variables.product.prodname_pro %}',
      )
    })

    test('restores variablescopilot', () => {
      expect(fix('{% data variablescopilot.copilot_business_short %}', 'es')).toBe(
        '{% data variables.copilot.copilot_business_short %}',
      )
    })

    test('leaves correct data tags unchanged', () => {
      const good = '{% data variables.copilot.copilot_business_short %}'
      expect(fix(good, 'es')).toBe(good)
    })
  })

  describe('symbolic operators in version conditions', () => {
    test('rewrites || and && in elsif and ifversion', () => {
      expect(fix('{% elsif fpt || ghec %}', 'ko')).toBe('{% elsif fpt or ghec %}')
      expect(fix('{%- ifversion fpt && ghes > 3.20 %}', 'ko')).toBe(
        '{%- ifversion fpt and ghes > 3.20 %}',
      )
    })

    test('leaves word operators and other tags unchanged', () => {
      const good = '{% elsif fpt or ghec %}'
      expect(fix(good, 'ko')).toBe(good)
      const other = '{% if a || b %}'
      expect(fix(other, 'ko')).toBe(other)
    })
  })

  describe('translated feature flag names in conditions', () => {
    test('restores the fr management-console-manage-ghes-parity flag', () => {
      expect(fix('{% ifversion management-console-manage-ghes-parité %}', 'fr')).toBe(
        '{% ifversion management-console-manage-ghes-parity %}',
      )
    })

    test('leaves the correct fr flag unchanged', () => {
      const good = '{% ifversion management-console-manage-ghes-parity %}'
      expect(fix(good, 'fr')).toBe(good)
    })

    test('restores the ru repository-collaborators flag', () => {
      expect(fix('{% ifversion репозиторий-совместная работа %}', 'ru')).toBe(
        '{% ifversion repository-collaborators %}',
      )
    })

    test('leaves the correct ru flag unchanged', () => {
      const good = '{% ifversion repository-collaborators %}'
      expect(fix(good, 'ru')).toBe(good)
    })
  })
})

describe('closing unclosed ifversion blocks', () => {
  const english = 'A {% ifversion ghec %}b{% endif %}\n\nC\n'

  test('adds a missing endif at the end of the paragraph that opens the block', () => {
    const translated = 'A {% ifversion ghec %}b\n\nC\n'
    expect(fix(translated, 'es', english)).toBe('A {% ifversion ghec %}b{% endif %}\n\nC\n')
  })

  test('leaves balanced content unchanged', () => {
    expect(fix(english, 'es', english)).toBe(english)
  })

  test('leaves content unchanged when the English source is unbalanced', () => {
    const unbalanced = 'A {% ifversion ghec %}b\n\nC\n'
    expect(fix(unbalanced, 'es', unbalanced)).toBe(unbalanced)
  })

  test('leaves content unchanged when the English block spans paragraphs', () => {
    const spanning = '{% ifversion ghec %}\n\nCloud{% endif %}\n\nCommon\n'
    const translated = '{% ifversion ghec %}\n\nNube\n\nComún\n'
    expect(fix(translated, 'es', spanning)).toBe(translated)
  })

  test('leaves content unchanged when a paragraph ends on an opener', () => {
    const singleParagraph = '{% ifversion ghec %}\nCloud\n{% endif %}\n\nCommon\n'
    const translated = '{% ifversion ghec %}\n\nNube\n\nComún\n'
    expect(fix(translated, 'es', singleParagraph)).toBe(translated)
  })

  test('leaves content unchanged when it has a comment block', () => {
    const englishComment =
      'A {% comment %}{% ifversion ghec %}{% endcomment %}{% ifversion ghec %}b{% endif %}\n'
    const translated = 'A {% comment %}{% ifversion ghec %}{% endcomment %}{% ifversion ghec %}b\n'
    expect(fix(translated, 'es', englishComment)).toBe(translated)
  })

  test('leaves content unchanged when a paragraph ends on an else', () => {
    const withElse = '{% ifversion ghec %}Cloud{% else %}Server{% endif %}\n\nCommon\n'
    const translated = '{% ifversion ghec %}Nube{% else %}\n\nComún\n'
    expect(fix(translated, 'es', withElse)).toBe(translated)
  })

  test('leaves content unchanged when the English closer is mid-paragraph', () => {
    const list = '1. {% ifversion ghes %}Server step{% endif %}\n2. Common step\n\nEnd\n'
    const translated = '1. {% ifversion ghes %}Paso del servidor\n2. Paso común\n\nFin\n'
    expect(fix(translated, 'es', list)).toBe(translated)
  })

  test('leaves content unchanged when a paragraph has sibling conditionals', () => {
    const siblings = '{% ifversion fpt %}A{% endif %}\nShared\n{% ifversion ghec %}B{% endif %}\n'
    const translated = '{% ifversion fpt %}A\nCompartido\n{% ifversion ghec %}B{% endif %}\n'
    expect(fix(translated, 'es', siblings)).toBe(translated)
  })

  test('leaves content unchanged when it has a raw block', () => {
    const englishRaw = 'A {% raw %}{% ifversion ghec %}b{% endif %}{% endraw %}\n\nC\n'
    const translated = 'A {% raw %}{% ifversion ghec %}b{% endraw %}\n\nC\n'
    expect(fix(translated, 'es', englishRaw)).toBe(translated)
  })
})
