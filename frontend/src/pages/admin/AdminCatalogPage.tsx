
import { useState } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import './index.css';
import { MoveButtons } from "./components/MoveButtons";
import { useAdminReorder } from "./components/useAdminReorder";
import { Loader } from "@/shared/ui/loader/Loader";
import { useToast } from "@/shared/ui/toast-notification";

type Kind = "volume" | "section" | "chapter";


interface Volume {
  id: string;
  slug: string;
  title: string;
  position: number;
}

interface Section {
  id: string;
  volumeId: string;
  slug: string;
  title: string;
  position: number;
}

interface Chapter {
  id: string;
  sectionId: string;
  parentId: string | null;
  slug: string;
  title: string;
  position: number;
}

interface CatalogTree {
  volumes: Volume[];
  sections: Section[];
  chapters: Chapter[];
}

export function AdminCatalogPage() {
  const queryClient = useQueryClient();

  const [kind, setKind] = useState<Kind>("volume");
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");

  const [volumeId, setVolumeId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [parentId, setParentId] = useState("");
  const [isPublished, setIsPublished] = useState(false);

  // const reorder = useAdminReorder();
  const reorder = useAdminReorder({
    onSuccess: () => show({ type: 'success', title: 'Успешно обновлено!' }),
    onError: (error) => show({ type: 'error', title: `Ошибка: ${error.message}` }),
  });
  const { show } = useToast();

  const treeQuery = useQuery({
    queryKey: ["admin", "catalog"],
    queryFn: async () => {
      const response = await fetch("/api/admin/catalog/tree");

      if (!response.ok) {
        throw new Error("Cannot load catalog");
      }

      return response.json() as Promise<CatalogTree>;
    },
  });

  const mutation = useMutation({
    mutationFn: async (body: unknown) => {
      const response = await fetch("/api/admin/catalog/nodes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }
    },

    onSuccess: async () => {
      setTitle("");
      setSlug("");

      await queryClient.invalidateQueries({
        queryKey: ["admin", "catalog"],
      });
    },
  });

  const tree = treeQuery.data;

  const orderedSections = (
    tree?.sections ?? []
  )
    .filter((section) => section.volumeId === volumeId)
    .sort(
      (a, b) =>
        a.position - b.position ||
        a.id.localeCompare(b.id),
    );

  const orderedChapters = (
    tree?.chapters ?? []
  )
    .filter(
      (chapter) =>
        chapter.sectionId === sectionId &&
        chapter.parentId === (parentId || null),
    )
    .sort(
      (a, b) =>
        a.position - b.position ||
        a.id.localeCompare(b.id),
    );

  const orderedItems =
    kind === "section"
      ? orderedSections
      : kind === "chapter"
        ? orderedChapters
        : [];

  const orderKind: "section" | "chapter" =
    kind === "chapter" ? "chapter" : "section";

  const canShowOrder =
    kind === "section"
      ? Boolean(volumeId)
      : kind === "chapter"
        ? Boolean(sectionId)
        : false;

  const sections = tree?.sections.filter(
    (section) => section.volumeId === volumeId,
  ) ?? [];

  const chapters = tree?.chapters.filter(
    (chapter) => chapter.sectionId === sectionId,
  ) ?? [];

  function handleCreate(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    const base = {
      type: kind,
      title: title.trim(),
      slug: slug.trim(),
    };

    if (kind === "volume") {
      mutation.mutate({
        ...base,
        isPublished,
      });
    } else if (kind === "section") {
      mutation.mutate({
        ...base,
        volumeId,
        isPublished,
      });
    } else {
      mutation.mutate({
        ...base,
        sectionId,
        parentId: parentId || null,
      });
    }
  }

  return (
    <main className="page">
      <h1>Управление каталогом</h1>

      {treeQuery.isPending && <Loader
        centered
        size="lg"
        label="Загрузка дерева..."
      />}
      {treeQuery.isError && (<p role="alert">
          Не удалось обновить каталог. Показаны ранее загруженные данные.
        </p>)}

      <form onSubmit={handleCreate} className="admin-form">
        <label>
          Что создаём?
          <select
            value={kind}
            onChange={(event) =>
              setKind(event.target.value as Kind)
            }
          >
            <option value="volume">Том</option>
            <option value="section">Раздел</option>
            <option value="chapter">Глава</option>
          </select>
        </label>

        {kind !== "volume" && (
          <label>
            Том
            <select
              value={volumeId}
              required
              onChange={(event) => {
                setVolumeId(event.target.value);
                setSectionId("");
                setParentId("");
              }}
            >
              <option value="">Выбрать том</option>
              {tree?.volumes.map((volume) => (
                <option key={volume.id} value={volume.id}>
                  {volume.title}
                </option>
              ))}
            </select>
          </label>
        )}

        {kind === "chapter" && (
          <>
            <label>
              Раздел
              <select
                value={sectionId}
                required
                onChange={(event) => {
                  setSectionId(event.target.value);
                  setParentId("");
                }}
              >
                <option value="">Выбрать раздел</option>
                {sections.map((section) => (
                  <option key={section.id} value={section.id}>
                    {section.title}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Родительская глава
              <select
                value={parentId}
                onChange={(event) =>
                  setParentId(event.target.value)
                }
              >
                <option value="">Нет — корневая глава</option>
                {chapters.map((chapter) => (
                  <option key={chapter.id} value={chapter.id}>
                    {chapter.title}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}

        <label>
          Название
          <input
            required
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Например, Переменные"
          />
        </label>

        <label>
          Slug
          <input
            required
            value={slug}
            onChange={(event) => setSlug(event.target.value)}
            placeholder="variables"
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
          />
        </label>

        {kind !== "chapter" && (
          <label>
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(event) =>
                setIsPublished(event.target.checked)
              }
            />
            Опубликовать сразу
          </label>
        )}

        <button disabled={mutation.isPending || !tree}>
          {mutation.isPending
            ? "Создание..."
            : "Создать"}
        </button>
      </form>

      {canShowOrder && (
        <section className="admin-order-section">
          <h2>
            {kind === "section"
              ? "Порядок разделов"
              : "Порядок глав"}
          </h2>

          <p className="muted">
            Используйте стрелки, чтобы изменить порядок
            элементов внутри выбранного родителя.
          </p>

          {orderedItems.length === 0 ? (
            <p className="muted">
              Здесь пока нет элементов.
            </p>
          ) : (
            <div className="admin-order-list">
              {orderedItems.map((item, index) => (
                <div
                  key={item.id}
                  className="admin-order-row"
                >
                  <span>
                    {index + 1}. {item.title}
                  </span>

                  <MoveButtons
                    isFirst={index === 0}
                    isLast={index === orderedItems.length - 1}
                    disabled={reorder.isPending}
                    onMove={(direction) => {
                      reorder.mutate({
                        kind: orderKind,
                        id: item.id,
                        direction,
                      });
                    }}
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  );
}
