
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router";

import { catalogQueries } from "@/shared/api/catalog/queries";
import { CatalogTree } from "@/widgets/catalog-tree/ui/CatalogTree";
import { ApiError } from "@/shared/api/client";

import './VolumePage.css';
import { Loader } from "@/shared/ui/loader/Loader";

export function VolumePage() {
  const { volumeSlug } = useParams<{ volumeSlug: string }>();

  const { data, isPending, error } = useQuery({
    ...catalogQueries.volume(volumeSlug ?? ""),
    enabled: Boolean(volumeSlug),
  });

  if (!volumeSlug) {
    return <p>Некорректный адрес тома.</p>;
  }

  if (isPending) {
    return (
      <Loader
      centered
      size="lg"
      label="Загрузка структуры.."
    />
    )
  }

  if (error) {
    if (error instanceof ApiError && error.status === 404) {
      return <p>Учебный том не найден.</p>;
    }

    return <p role="alert">Не удалось загрузить материалы.</p>;
  }

  if (!data) {
    return null;
  }

  return (
    <div className="page volume-page">
      <Link to="/learn">← Все направления</Link>
      <div className="volume-catalog"><h1>{data.title}</h1>
      {/* {data.description && (
        <p className="muted">{data.description}</p>
      )} */}

      <div className="catalog-content">
        {data.sections.length === 0 ? (
          <p>В этом томе пока нет опубликованных разделов.</p>
        ) : (
          <CatalogTree volume={data} />
        )}
      </div></div>
      

      
    </div>
  );
}
