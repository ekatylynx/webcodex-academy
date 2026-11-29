
import { useQuery } from "@tanstack/react-query";
import { Link, NavLink, Outlet } from "react-router";

import './index.css';
import { Loader } from "@/shared/ui/loader/Loader";

export function AdminLayout() {
  const adminQuery = useQuery({
    queryKey: ["admin", "me"],
    queryFn: async () => {
      const response = await fetch("/api/admin/me");

      if (!response.ok) {
        throw new Error("Administrator access required");
      }

      return response.json() as Promise<{
        isAdmin: boolean;
      }>;
    },
    retry: false,
  });

  if (adminQuery.isPending) {
    return (<Loader
      centered
      size="lg"
      label="Проверка доступа..."
    />)
  }

  if (adminQuery.isError || !adminQuery.data.isAdmin) {
    return (
      <main className="page">
        <h1>Доступ запрещён</h1>
        <p>Эта страница предназначена для администратора.</p>
        <Link to="/learn">Вернуться к обучению</Link>
      </main>
    );
  }

  return (
    <div className="page admin-page">
      <header>
        <h1>Панель администратора</h1>
      </header>

      <nav className="admin-nav">
        <NavLink to="/admin/catalog">
          Каталог
        </NavLink>

        <NavLink to="/admin/articles">
          Статьи
        </NavLink>

        <NavLink to="/admin/quizzes">
          Тесты
        </NavLink>
      </nav>

      <Outlet />
    </div>
  );
}
