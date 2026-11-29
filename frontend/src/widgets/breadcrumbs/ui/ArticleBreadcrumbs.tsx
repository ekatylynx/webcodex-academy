import { Link } from 'react-router'
import './ArticleBreadcrumbs.css'

interface ArticleBreadcrumbsProps {
  volumeSlug: string;
  volumeTitle: string;
  sectionTitle: string;
  // articleTitle: string;
}

export function ArticleBreadcrumbs({
  volumeSlug,
  volumeTitle,
  sectionTitle,
  // articleTitle
}: ArticleBreadcrumbsProps) {
  return (
    <nav className="breadcrumbs" aria-label="Хлебные крошки">
      <Link to="/learn">Каталог</Link>

      <span aria-hidden="true">/</span>

      <Link to={`/learn/${volumeSlug}`}>
        {volumeTitle}
      </Link>

      <span>/</span>
      <span>{sectionTitle}</span>
      {/* <span>/</span> */}
      {/* <span>{chapter.title}</span> */}
    </nav>
  )
}