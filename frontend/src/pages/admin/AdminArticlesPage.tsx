
import { useState, type ComponentProps } from "react";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { ArticleMarkdown } from "@/shared/ui/markdown";

import { MoveButtons } from "./components/MoveButtons";
import { useAdminReorder } from "./components/useAdminReorder";

import './index.css';
import { Loader } from "@/shared/ui/loader/Loader";

interface CatalogTree {
  volumes: Array<{ id: string; title: string }>;
  sections: Array<{
    id: string;
    title: string;
    volumeId: string;
  }>;
  chapters: Array<{
    id: string;
    title: string;
    sectionId: string;
    parentId: string | null;
  }>;
}

interface ArticleItem {
  id: string;
  title: string;
  slug: string;
  status: string;
  chapterId: string;
  position: number;
}

interface ExistingArticle {
  id: string;
  title: string;
  slug: string;
  chapterId: string;
  summary: string;
  status: "draft" | "published";
  estimatedReadMinutes: number;
  markdown: string;
  gitSha: string;
}

interface SaveResult {
  id: string;
  gitSha: string;
  syncStatus: "synced" | "pending_sync";
}

interface ArticleForm {
  articleId: string;
  chapterId: string;
  title: string;
  slug: string;
  summary: string;
  markdown: string;
  status: "draft" | "published";
  minutes: number;
  gitSha: string | null;
}

function createEmptyForm(): ArticleForm {
  return {
    articleId: "",
    chapterId: "",
    title: "",
    slug: "",
    summary: "",
    markdown: "",
    status: "draft",
    minutes: 5,
    gitSha: null,
  };
}

async function adminGet<T>(path: string): Promise<T> {
  const response = await fetch(`/api/admin${path}`);

  if (!response.ok) {
    throw new Error(await response.text());
  }

  return response.json() as Promise<T>;
}

export function AdminArticlesPage() {
  const client = useQueryClient();

  const [editingId, setEditingId] = useState("");
  const [draft, setDraft] = useState<ArticleForm | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [orderChapterId, setOrderChapterId] = useState("");

  const tree = useQuery({
    queryKey: ["admin", "catalog"],
    queryFn: () => adminGet<CatalogTree>("/catalog/tree"),
  });

  const articles = useQuery({
    queryKey: ["admin", "articles"],
    queryFn: () => adminGet<ArticleItem[]>("/articles"),
  });


  const reorder = useAdminReorder();

  const orderedArticles = (articles.data ?? [])
    .filter(
      (article) => article.chapterId === orderChapterId,
    )
    .sort(
      (a, b) =>
        a.position - b.position ||
        a.id.localeCompare(b.id),
    );

  const existing = useQuery({
    queryKey: ["admin", "article", editingId],
    queryFn: () =>
      adminGet<ExistingArticle>(`/articles/${editingId}`),
    enabled: Boolean(editingId),
    refetchOnWindowFocus: false,
  });

  const loadedArticle =
    existing.data?.id === editingId
      ? existing.data
      : undefined;

  const initialForm: ArticleForm = loadedArticle
    ? {
      articleId: loadedArticle.id,
      chapterId: loadedArticle.chapterId,
      title: loadedArticle.title,
      slug: loadedArticle.slug,
      summary: loadedArticle.summary ?? "",
      markdown: loadedArticle.markdown,
      status: loadedArticle.status,
      minutes: loadedArticle.estimatedReadMinutes ?? 5,
      gitSha: loadedArticle.gitSha,
    }
    : createEmptyForm();

  const form = draft ?? initialForm;

  const {
    chapterId,
    title,
    slug,
    summary,
    markdown,
    status,
    minutes,
  } = form;

  function updateField<K extends keyof ArticleForm>(
    field: K,
    value: ArticleForm[K],
  ) {
    setDraft((current) => ({
      ...(current ?? form),
      [field]: value,
    }));
  }

  const saveMutation = useMutation({
    mutationFn: async (): Promise<SaveResult> => {
      const body = {
        title,
        summary,
        markdown,
        status,
        estimatedReadMinutes: minutes,
      };

      const isEdit = Boolean(editingId);

      if (
        isEdit &&
        (form.articleId !== editingId || !form.gitSha)
      ) {
        throw new Error("Статья не загружена");
      }

      const response = await fetch(
        isEdit
          ? `/api/admin/articles/${editingId}`
          : "/api/admin/articles",
        {
          method: isEdit ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            isEdit
              ? {
                ...body,
                expectedSha: form.gitSha,
              }
              : {
                ...body,
                chapterId,
                slug,
              },
          ),
        },
      );

      if (!response.ok) {
        throw new Error(await response.text());
      }

      return response.json() as Promise<SaveResult>;
    },

    onSuccess: async (result) => {
      setDraft((current) => {
        if (!current || current.articleId !== result.id) {
          return current;
        }

        return {
          ...current,
          gitSha: result.gitSha,
        };
      });

      await Promise.all([
        client.invalidateQueries({
          queryKey: ["admin", "articles"],
        }),
        client.invalidateQueries({
          queryKey: ["admin", "article"],
        }),
        client.invalidateQueries({
          queryKey: ["catalog"],
        }),
      ]);
    },
  });

  const syncMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch("/api/admin/content/sync", {
        method: "POST",
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      return response.json() as Promise<{ synced: boolean }>;
    },

    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({
          queryKey: ["admin", "articles"],
        }),

        client.invalidateQueries({
          queryKey: ["admin", "catalog"],
        }),

        client.invalidateQueries({
          queryKey: ["catalog"],
        }),
      ]);
    },
  });

  function resetForm() {
    setEditingId("");
    setDraft(null);
    setShowPreview(false);
    saveMutation.reset();
  }

  const handleSave: ComponentProps<"form">["onSubmit"] = (event) => {
    event.preventDefault();

    if (saveMutation.isPending) {
      return;
    }

    saveMutation.mutate();
  };

  function chapterLabel(
    chapter: CatalogTree["chapters"][number],
  ): string {
    const data = tree.data;
    if (!data) return chapter.title;

    const parents: string[] = [];
    let current = chapter;
    const visited = new Set<string>();

    while (current && !visited.has(current.id)) {
      visited.add(current.id);
      parents.unshift(current.title);

      const parent = data.chapters.find(
        (item) => item.id === current.parentId,
      );

      if (!parent) break;
      current = parent;
    }

    const section = data.sections.find(
      (item) => item.id === chapter.sectionId,
    );

    const volume = data.volumes.find(
      (item) => item.id === section?.volumeId,
    );

    return [
      volume?.title,
      section?.title,
      ...parents,
    ].filter(Boolean).join(" / ");
  }

  return (
    <section>
      <h2>Редактор статей</h2>

      <div className="admin-toolbar">
        <button type="button" onClick={resetForm}>
          + Новая статья
        </button>

        <select
          value={editingId}
          onChange={(event) => {
            const id = event.target.value;

            if (!id) {
              resetForm();
              return;
            }

            setEditingId(id);
            setDraft(null);
            setShowPreview(false);
            saveMutation.reset();
          }}
        >
          <option value="">Выбрать существующую статью</option>
          {articles.data?.map((article) => (
            <option key={article.id} value={article.id}>
              {article.title} ({article.status})
            </option>
          ))}
        </select>
      </div>

      {existing.isPending && editingId && (
        <Loader
          centered
          size="lg"
          label="Загружаем статью из GitHub..."
        />
      )}

      {existing.isError && editingId && (
        <p role="alert">Не удалось загрузить статью.</p>
      )}

      {(!editingId || existing.isSuccess) && (
        <form onSubmit={handleSave} className="admin-form">
          <label>
            Глава
            <select
              required
              value={chapterId}
              disabled={Boolean(editingId)}
              onChange={(event) =>
                updateField("chapterId", event.target.value)
              }
            >
              <option value="">Выберите главу</option>
              {tree.data?.chapters.map((chapter) => (
                <option key={chapter.id} value={chapter.id}>
                  {chapterLabel(chapter)}
                </option>
              ))}
            </select>
          </label>

          <label>
            Название
            <input
              required
              value={title}
              onChange={(event) =>
                updateField("title", event.target.value)
              }
            />
          </label>

          <label>
            Slug
            <input
              required
              value={slug}
              disabled={Boolean(editingId)}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              onChange={(event) =>
                updateField("slug", event.target.value)
              }
            />
          </label>

          <label>
            Краткое описание
            <textarea
              value={summary}
              maxLength={1000}
              rows={3}
              onChange={(event) =>
                updateField("summary", event.target.value)
              }
            />
          </label>

          <div className="admin-form-row">
            <label>
              Статус
              <select
                value={status}
                onChange={(event) => {
                  const value = event.target.value;

                  if (value === "draft" || value === "published") {
                    updateField("status", value);
                  }
                }

                }
              >
                <option value="draft">Черновик</option>
                <option value="published">Опубликовано</option>
              </select>
            </label>

            <label>
              Время чтения, мин
              <input
                type="number"
                min={1}
                max={180}
                value={minutes}
                onChange={(event) =>
                  updateField("minutes", Number(event.target.value))
                }
              />
            </label>
          </div>

          <label>
            Markdown
            <textarea
              className="admin-markdown-editor"
              required
              value={markdown}
              onChange={(event) =>
                updateField("markdown", event.target.value)
              }
              placeholder="# Название статьи"
              rows={18}
            />
          </label>

          <button
            type="button"
            onClick={() => setShowPreview(!showPreview)}
          >
            {showPreview
              ? "Скрыть предпросмотр"
              : "Показать предпросмотр"}
          </button>

          {showPreview && (
            <div className="admin-preview">
              <ArticleMarkdown content={markdown} />
            </div>
          )}

          <button
            type="submit"
            disabled={
              saveMutation.isPending ||
              (!editingId && !chapterId)
            }
          >
            {saveMutation.isPending
              ? "Сохранение..."
              : "Сохранить в GitHub"}
          </button>
        </form>
      )}

      {saveMutation.isSuccess && (
        <p role="status">
          {saveMutation.data.syncStatus === "synced"
            ? "Статья сохранена в GitHub и синхронизирована."
            : "Статья сохранена в GitHub, но синхронизация не завершена."}
        </p>
      )}

      {saveMutation.isError && (
        <p role="alert">
          Ошибка сохранения: {saveMutation.error.message}
        </p>
      )}

      {saveMutation.data?.syncStatus === "pending_sync" && (
        <button
          type="button"
          disabled={syncMutation.isPending}
          onClick={() => syncMutation.mutate()}
        >
          Повторить синхронизацию
        </button>
      )}

      {syncMutation.isSuccess && (
        <p role="status">Синхронизация выполнена.</p>
      )}

      {syncMutation.isError && (
        <p role="alert">
          Ошибка синхронизации: {syncMutation.error.message}
        </p>
      )}


      <section className="admin-article-order">
        <h2>Порядок статей</h2>

        <p className="muted">
          Выберите главу, чтобы изменить порядок
          расположенных в ней статей.
        </p>

        <label>
          Глава
          <select
            value={orderChapterId}
            onChange={(event) =>
              setOrderChapterId(event.target.value)
            }
          >
            <option value="">Выберите главу</option>

            {tree.data?.chapters.map((chapter) => (
              <option
                key={chapter.id}
                value={chapter.id}
              >
                {chapterLabel(chapter)}
              </option>
            ))}
          </select>
        </label>

        {orderChapterId && (
          <>
            {articles.isPending ? (
              <Loader
                centered
                size="lg"
                label="Загрузка статей..."
              />
            ) : articles.isError ? (
              <p role="alert">
                Не удалось загрузить статьи.
              </p>
            ) : orderedArticles.length === 0 ? (
              <p className="muted">
                В этой главе пока нет статей.
              </p>
            ) : (
              <div className="admin-order-list">
                {orderedArticles.map((article, index) => (
                  <div
                    key={article.id}
                    className="admin-order-row"
                  >
                    <span>
                      {index + 1}. {article.title}
                    </span>

                    <MoveButtons
                      isFirst={index === 0}
                      isLast={
                        index === orderedArticles.length - 1
                      }
                      disabled={
                        reorder.isPending ||
                        syncMutation.isPending ||
                        Boolean(editingId)
                      }
                      onMove={(direction) => {
                        syncMutation.reset();

                        reorder.mutate({
                          kind: "article",
                          id: article.id,
                          direction,
                        });
                      }}
                    />
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {editingId && orderChapterId && (
          <p className="muted">
            Для изменения порядка сначала завершите
            редактирование статьи и нажмите «Новая статья».
          </p>
        )}

        {reorder.isError && (
          <p role="alert" className="quiz-error">
            Не удалось изменить порядок:{" "}
            {reorder.error.message}
          </p>
        )}

        {reorder.isSuccess &&
          reorder.data.syncStatus === "synced" && (
            <p role="status">
              Порядок статей успешно обновлён.
            </p>
          )}

        {reorder.data?.syncStatus === "pending_sync" &&
          !syncMutation.isSuccess && (
            <div>
              <p role="alert">
                Изменения сохранены в GitHub,
                но PostgreSQL ещё не синхронизирован.
              </p>

              <button
                type="button"
                disabled={syncMutation.isPending}
                onClick={() => syncMutation.mutate()}
              >
                {syncMutation.isPending
                  ? "Синхронизация..."
                  : "Повторить синхронизацию"}
              </button>
            </div>
          )}

        {syncMutation.isSuccess && (
          <p role="status">
            Синхронизация успешно завершена.
          </p>
        )}

        {syncMutation.isError && (
          <p role="alert" className="quiz-error">
            Ошибка синхронизации:{" "}
            {syncMutation.error.message}
          </p>
        )}
      </section>
    </section>
  );
}
