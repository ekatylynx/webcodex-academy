
import { useQuery } from "@tanstack/react-query";

import { authClient } from "../../shared/auth/client";
import { progressQueries } from "./queries";

import './ProgressSummary.css';

export function ProgressSummary() {
  const { data: session } = authClient.useSession();

  const { data, isPending, isError } = useQuery({
    ...progressQueries.summary(session?.user.id ?? ""),
    enabled: Boolean(session?.user.id),
  });

  if (!session?.user) {
    return null;
  }

  if (isPending) {
    return <p>Загрузка прогресса...</p>;
  }

  if (isError || !data) {
    return <p>Не удалось загрузить статистику.</p>;
  }

  return (
    <section className="progress-summary">
      <h2>Ваш прогресс обучения</h2>

      <div className="progress-stats">
        <div>
          <strong>{data.totalArticles}</strong>
          <span>Всего статей</span>
        </div>

        <div>
          <strong>{data.completedArticles}</strong>
          <span>Завершено</span>
        </div>

        <div>
          <strong>{data.completionPercent}%</strong>
          <span>Прогресс</span>
        </div>
      </div>

      <progress
        value={data.completedArticles}
        max={Math.max(data.totalArticles, 1)}
        aria-label="Прогресс чтения статей"
      />
    </section>
  );
}
