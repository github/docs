import type { ArticleCardItems, ChildTocItem, TocItem } from '@/landings/types'
import { fuzzyMatchScore, stripStopWords } from '@/landings/lib/fuzzy-match'

const STOP_WORD_THRESHOLD = 0.8

// The server filters articles from the URL query during render, and scoring cost grows with query length.
export const MAX_QUERY_LENGTH = 100

// Parents with childTocItems are index pages, not article cards.
const flattenArticlesRecursive = (articles: (TocItem | ChildTocItem)[]): ArticleCardItems => {
  const flattened: ArticleCardItems = []

  for (const article of articles) {
    if (article.childTocItems && article.childTocItems.length > 0) {
      flattened.push(...flattenArticlesRecursive(article.childTocItems))
    } else {
      flattened.push(article as ChildTocItem)
    }
  }

  return flattened
}

// Pass the page locale so server and browser sort with the same collation and
// hydrate the same cards. Pass sortByTitle: false to keep the authored children order.
export const flattenArticles = (
  articles: (TocItem | ChildTocItem)[],
  locale?: string,
  { sortByTitle = true }: { sortByTitle?: boolean } = {},
): ArticleCardItems => {
  const flattened = flattenArticlesRecursive(articles)
  const seen = new Set<string>()
  const deduped = flattened.filter((article) => {
    if (seen.has(article.fullPath)) return false
    seen.add(article.fullPath)
    return true
  })
  if (!sortByTitle) return deduped
  return deduped.sort((a, b) => a.title.localeCompare(b.title, locale))
}

// Words that appear in most titles or intros add little signal because they
// match nearly every article.
export const deriveStopWords = (
  articles: ArticleCardItems,
  threshold = STOP_WORD_THRESHOLD,
): string[] => {
  if (articles.length === 0) return []
  const wordCounts = new Map<string, number>()
  for (const article of articles) {
    const uniqueWords = new Set(
      [article.title, article.intro].join(' ').toLowerCase().split(/\s+/).filter(Boolean),
    )
    for (const w of uniqueWords) wordCounts.set(w, (wordCounts.get(w) || 0) + 1)
  }
  const minCount = articles.length * threshold
  return [...wordCounts.entries()].filter(([, count]) => count >= minCount).map(([word]) => word)
}

// Search matches title, intro, and category fields; queries made only of stop
// words return every article with a neutral 0.5 score.
export const searchArticles = (
  articles: ArticleCardItems,
  query: string,
  stopWords: string[],
): ArticleCardItems => {
  const cleanedQuery = stripStopWords(query.trim().slice(0, MAX_QUERY_LENGTH), stopWords)

  const scored = articles
    .map((article) => {
      if (!cleanedQuery) return { article, score: 0.5 }

      let maxScore = -1
      const searchableValues = [article.title, article.intro, ...(article.category || [])].filter(
        (v): v is string => typeof v === 'string',
      )

      for (const value of searchableValues) {
        const cleanedValue = stripStopWords(value, stopWords)
        maxScore = Math.max(maxScore, fuzzyMatchScore(cleanedValue, cleanedQuery))
      }
      return { article, score: maxScore }
    })
    .filter(({ score }) => score >= 0)
    .sort((a, b) => b.score - a.score)

  return scored.map(({ article }) => article)
}
