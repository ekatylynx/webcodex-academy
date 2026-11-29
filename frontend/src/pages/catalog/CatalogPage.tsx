
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";

import { catalogQueries } from "@/shared/api/catalog/queries";
import { ProgressSummary } from "@/features/progress/ProgressSummary";

import './CatalogPage.css';
import { Loader } from "@/shared/ui/loader/Loader";

export function CatalogPage() {
  const { data, isPending, isError } = useQuery(
    catalogQueries.volumes(),
  );

  if (isPending) {
    return (
      <Loader
      centered
      size="lg"
      label="Загружаем статьи…"
    />
    )
  }

  if (isError) {
    return <p role="alert">Не удалось загрузить каталог.</p>;
  }

  return (
    <div className="page catalog-page">
      <h1>Учебные материалы</h1>
      <ProgressSummary />
      <p className="muted">
        Выберите направление, с которого хотите начать обучение.
      </p>

      {data.length === 0 ? (
        <p>Опубликованных учебных материалов пока нет.</p>
      ) : (
        <div className="volume-grid">
          {data.map((volume) => (
            <Link
              key={volume.id}
              to={`/learn/${volume.slug}`}
              className="volume-card"
            >
              <h2>{volume.title}</h2>
              <p>{volume.description ?? "Учебный раздел"}</p>
              <span>Открыть материалы →</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
