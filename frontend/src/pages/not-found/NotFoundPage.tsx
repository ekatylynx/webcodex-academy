import { Link } from "react-router";
import './NotFoundPage.css';

export function NotFoundPage() {
  return (
    <div className="notFoundPage">
      <h1>Страница не найдена</h1>
      <p>Этот экран появляется, когда нужной вам страницы больше нет или она доступна по другой ссылке.</p>
      <Link to="/learn">На главную</Link>
    </div>
  );
}
