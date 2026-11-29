import type { Static } from '@sinclair/typebox'
import type { FastifyPluginAsync } from 'fastify'
import { Type } from '@sinclair/typebox'

import { AppDataSource } from '../../db/data-source.js'

const SearchQuerySchema = Type.Object({
  q: Type.String({
    minLength: 1,
    maxLength: 120,
  }),

  page: Type.Optional(
    Type.Integer({
      minimum: 1,
      maximum: 10000,
    }),
  ),
})

type SearchQuery = Static<typeof SearchQuerySchema>

interface SearchDbRow {
  id: string
  title: string
  slug: string
  summary: string | null
  chapterId: string
  volumeSlug: string
  sectionSlug: string
  chapterSlug: string
  snippet: string
}

interface CountRow {
  total: number
}

interface DictionaryRow {
  word: string
  score: number
}

interface SearchMatches {
  total: number
  items: SearchDbRow[]
}

const PAGE_SIZE = 20

/**
 * SQL для полнотекстового поиска.
 *
 * Используем:
 * - russian: русская морфология;
 * - simple: дополнительные технические термины.
 *
 * Черновики и неопубликованные разделы
 * не попадают в публичные результаты.
 */
const SEARCH_FROM = `
  FROM article_search_index AS i

  JOIN articles AS a
    ON a.id = i.article_id

  JOIN chapters AS c
    ON c.id = a.chapter_id

  JOIN sections AS s
    ON s.id = c.section_id

  JOIN volumes AS v
    ON v.id = s.volume_id

  CROSS JOIN (
    SELECT
      websearch_to_tsquery(
        'russian'::regconfig,
        $1::text
      ) AS russian_query,

      websearch_to_tsquery(
        'simple'::regconfig,
        $1::text
      ) AS simple_query
  ) AS search

  WHERE
    a.status = 'published'
    AND s.is_published = true
    AND v.is_published = true

    AND (
      i.search_vector @@ search.russian_query
      OR
      i.search_vector @@ search.simple_query
    )
`

/**
 * Выполняет обычный полнотекстовый поиск.
 *
 * Эту же функцию используем для:
 * 1. исходного запроса;
 * 2. исправленного запроса.
 */
async function findArticles(
  query: string,
  page: number,
): Promise<SearchMatches> {
  const offset = (page - 1) * PAGE_SIZE

  const countRows = await AppDataSource.query(
    `
    SELECT COUNT(*)::int AS total
    ${SEARCH_FROM}
    `,
    [query],
  ) as CountRow[]

  const total = countRows[0]?.total ?? 0

  if (total === 0) {
    return {
      total: 0,
      items: [],
    }
  }

  const rows = await AppDataSource.query(
    `
    SELECT
      a.id,
      a.title,
      a.slug,
      a.summary,

      a.chapter_id AS "chapterId",

      v.slug AS "volumeSlug",
      s.slug AS "sectionSlug",
      c.slug AS "chapterSlug",

      ts_headline(
        'russian'::regconfig,

        COALESCE(
          NULLIF(i.body_text, ''),
          NULLIF(i.summary, ''),
          i.title
        ),

        CASE
          WHEN i.search_vector @@ search.russian_query
            THEN search.russian_query
          ELSE search.simple_query
        END,

        'MaxWords=35, MinWords=12, MaxFragments=1, StartSel=__SEARCH_BEGIN__, StopSel=__SEARCH_END__'
      ) AS snippet

    ${SEARCH_FROM}

    ORDER BY
      (
        ts_rank_cd(
          i.search_vector,
          search.russian_query,
          32
        ) * 2

        +

        ts_rank_cd(
          i.search_vector,
          search.simple_query,
          32
        )
      ) DESC,

      a.title ASC,
      a.id ASC

    LIMIT $2
    OFFSET $3
    `,
    [query, PAGE_SIZE, offset],
  ) as SearchDbRow[]

  const items = rows.map(row => ({
    ...row,

    // React будет отображать обычный текст,
    // без вставки HTML из поискового результата.
    snippet: row.snippet
      .replaceAll('__SEARCH_BEGIN__', '')
      .replaceAll('__SEARCH_END__', ''),
  }))

  return {
    total,
    items,
  }
}

/**
 * Ищет наиболее похожее слово в словаре.
 *
 * word % $1:
 *   индексируемое триграммное сравнение.
 *
 * similarity >= 0.42:
 *   дополнительная защита от слишком
 *   слабых совпадений.
 *
 * Ограничение длины:
 *   не предлагаем короткое слово вместо
 *   значительно более длинного.
 */
async function findClosestWord(
  word: string,
): Promise<string | null> {
  const rows = await AppDataSource.query(
    `
    SELECT
      word,
      similarity(word, $1::text) AS score

    FROM article_search_dictionary

    WHERE
      word % $1::text

      AND abs(
        char_length(word) -
        char_length($1::text)
      ) <= 2

      AND similarity(
        word,
        $1::text
      ) >= 0.42

    ORDER BY
      score DESC,
      document_count DESC,
      word ASC

    LIMIT 1
    `,
    [word],
  ) as DictionaryRow[]

  return rows[0]?.word ?? null
}

/**
 * Исправляет опечатки по отдельным словам.
 *
 * Например:
 * "облать видимасти"
 *   ->
 * "область видимости"
 *
 * Ограничения:
 * - только простые запросы из слов;
 * - максимум 8 слов;
 * - короткие слова (< 4 символов)
 *   не исправляем.
 *
 * Сложный синтаксис websearch_to_tsquery
 * (кавычки, OR, минус) оставляем без изменений,
 * чтобы не искажать намерение пользователя.
 */
async function correctSearchQuery(
  query: string,
): Promise<string | null> {
  const normalized = query
    .toLocaleLowerCase('ru-RU')
    .trim()
    .replace(/\s+/g, ' ')

  const simpleQueryPattern
    = /^[\p{L}\p{N}]+(?:\s+[\p{L}\p{N}]+){0,7}$/u

  if (!simpleQueryPattern.test(normalized)) {
    return null
  }

  const words = normalized.split(' ')

  const correctedWords: string[] = []

  let hasChanges = false

  for (const word of words) {
    // Короткие слова слишком неоднозначны
    // для исправления по триграммам.
    if ([...word].length < 4) {
      correctedWords.push(word)
      continue
    }

    const closest = await findClosestWord(word)

    const corrected = closest ?? word

    if (corrected !== word) {
      hasChanges = true
    }

    correctedWords.push(corrected)
  }

  if (!hasChanges) {
    return null
  }

  return correctedWords.join(' ')
}

export const searchRoutes: FastifyPluginAsync
  = async (app) => {
    app.get<{ Querystring: SearchQuery }>(
      '/search',
      {
        schema: {
          querystring: SearchQuerySchema,
        },
      },
      async (request, reply) => {
        const query = request.query.q.trim()

        const page = request.query.page ?? 1

        if (!query) {
          return reply.code(400).send({
            error: 'Search query cannot be empty',
          })
        }

        // Этап 1. Обычный полнотекстовый поиск.
        const exact = await findArticles(
          query,
          page,
        )

        if (exact.total > 0) {
          return {
            query,
            correctedQuery: null,
            matchMode: 'exact' as const,
            ...exact,
            page,
            pageSize: PAGE_SIZE,
            totalPages: Math.ceil(
              exact.total / PAGE_SIZE,
            ),
          }
        }

        // Этап 2. Подбираем исправление
        // только при отсутствии результатов.
        const correctedQuery
          = await correctSearchQuery(query)

        if (correctedQuery) {
          // Этап 3. Повторяем Full-Text Search.
          const fuzzy = await findArticles(
            correctedQuery,
            page,
          )

          if (fuzzy.total > 0) {
            return {
              query,
              correctedQuery,
              matchMode: 'fuzzy' as const,
              ...fuzzy,
              page,
              pageSize: PAGE_SIZE,
              totalPages: Math.ceil(
                fuzzy.total / PAGE_SIZE,
              ),
            }
          }
        }

        // Ничего не найдено даже с исправлением.
        return {
          query,
          correctedQuery: null,
          matchMode: 'none' as const,
          items: [],
          total: 0,
          page,
          pageSize: PAGE_SIZE,
          totalPages: 0,
        }
      },
    )
  }
