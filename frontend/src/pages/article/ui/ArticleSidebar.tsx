import type { ComponentProps } from "react";

import { CatalogTree } from "@/widgets/catalog-tree";
import './ArticleSidebar.css';

type ArticleSidebarProps = ComponentProps<typeof CatalogTree>;

export function ArticleSidebar(props: ArticleSidebarProps) {
  return (
    <aside
      className="reader-sidebar"
      aria-label="Навигация по курсу"
    >
      <CatalogTree {...props} />
    </aside>
  );
}
