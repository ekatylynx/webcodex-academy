
import { useQuery } from "@tanstack/react-query";

import {
  Link,
  useSearchParams,
} from "react-router";

import { SearchForm } from "@/shared/ui/search";
import { getArticleUrl } from "@/shared/lib/article-routes";

import "./SearchPage.css";

interface SearchItem {
  id: string;
  title: string;
  slug: string;
  summary: string | null;
  chapterId: string;
  volumeSlug: string;
  sectionSlug: string;
  chapterSlug: string;
  snippet: string;
}

interface SearchResponse {
  query: string;

  correctedQuery: string | null;
  matchMode: "exact" | "fuzzy" | "none";

  items: SearchItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

async function searchArticles(
  query: string,
  page: number,
): Promise<SearchResponse> {
  const params = new URLSearchParams({
    q: query,
    page: String(page),
  });

  const response = await fetch(
    `/api/search?${params.toString()}`,
  );

  if (!response.ok) {
    throw new Error(
      `Ошибка поиска: HTTP ${response.status}`,
    );
  }

  return response.json() as Promise<SearchResponse>;
}

function getSearchPageUrl(
  query: string,
  page: number,
): string {
  const params = new URLSearchParams({
    q: query,
    page: String(page),
  });

  return `/search?${params.toString()}`;
}

export function SearchPage() {
  const [searchParams] = useSearchParams();

  const query = (searchParams.get("q") ?? "").trim();

  const rawPage = Number(
    searchParams.get("page") ?? "1",
  );

  const page =
    Number.isInteger(rawPage) &&
      rawPage >= 1 &&
      rawPage <= 10000
      ? rawPage
      : 1;

  const search = useQuery({
    queryKey: ["public", "search", query, page],

    queryFn: () =>
      searchArticles(query, page),

    enabled: query.length > 0 && query.length <= 120,

    staleTime: 30_000,
  });

  return (
    <main className="search-page">
      <h1>Поиск по статьям</h1>
      <div className="search-form-container">
        <SearchForm key={query} initialQuery={query} />
      </div>
      {!query && (
        <p className="search-page__message">
          Введите слово или фразу и нажмите Enter.
        </p>
      )}

      {query.length > 120 && (
        <p role="alert">
          Поисковый запрос слишком длинный.
        </p>
      )}

      {query && query.length <= 120 && (
        <section
          className="search-results"
          aria-live="polite"
          aria-busy={search.isPending}
        >
          <h2>
            Результаты поиска
          </h2>

          {search.isPending && (
            <p className="search-page__message">
              Ищем статьи...
            </p>
          )}

          {search.isError && (
            <div role="alert">
              <p>
                Не удалось выполнить поиск.
              </p>

              <p>{search.error.message}</p>
            </div>
          )}

          {search.isSuccess && (
            <>
              {search.data.matchMode === "fuzzy" &&
                search.data.correctedQuery && (
                  <p
                    className="search-results__correction"
                    role="status"
                  >
                    По запросу «{query}» точных совпадений нет.
                    {" "}Показаны результаты по запросу{" "}
                    <strong>
                      «{search.data.correctedQuery}»
                    </strong>.
                  </p>
                )}
              <p className="search-results__count">
                По запросу «{query}» найдено:{" "}
                <strong>{search.data.total}</strong>
              </p>

              {search.data.total === 0 ? (
                <div className="search-empty">
                  <h3>Ничего не найдено</h3>

                  <p>
                    Попробуйте изменить запрос
                    или использовать другие слова.
                  </p>
                </div>
              ) : (
                <>
                  <ol className="search-results__list">
                    {search.data.items.map((article) => (
                      <li
                        key={article.id}
                        className="search-result"
                      >
                        <h3>
                          <Link
                            to={getArticleUrl(article)}
                          >
                            {article.title}
                          </Link>
                        </h3>

                        {article.summary && (
                          <p className="search-result__summary">
                            {article.summary}
                          </p>
                        )}

                        {article.snippet && (
                          <p className="search-result__snippet">
                            {article.snippet}
                          </p>
                        )}
                      </li>
                    ))}
                  </ol>

                  {search.data.totalPages > 1 && (
                    <nav
                      className="search-pagination"
                      aria-label="Страницы результатов поиска"
                    >
                      {page > 1 && (
                        <Link
                          to={getSearchPageUrl(
                            query,
                            page - 1,
                          )}
                        >
                          ← Предыдущая
                        </Link>
                      )}

                      <span>
                        Страница {page} из{" "}
                        {search.data.totalPages}
                      </span>

                      {page < search.data.totalPages && (
                        <Link
                          to={getSearchPageUrl(
                            query,
                            page + 1,
                          )}
                        >
                          Следующая →
                        </Link>
                      )}
                    </nav>
                  )}
                </>
              )}
            </>
          )}
        </section>
      )}
    </main>
  );
}
