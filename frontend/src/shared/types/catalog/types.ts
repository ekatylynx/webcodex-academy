
export interface Volume {
  id: string;
  slug: string;
  title: string;
  description: string | null;
}

export interface ArticleSummary {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  position: number;
  estimatedReadMinutes: number | null;
}

export interface Chapter {
  id: string;
  parentId: string | null;
  slug: string;
  title: string;
  position: number;
  articles: ArticleSummary[];
}

export interface Section {
  id: string;
  slug: string;
  title: string;
  position: number;
  chapters: Chapter[];
}

export interface VolumeDetails extends Volume {
  sections: Section[];
}

export interface ArticleDetails {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  estimatedReadMinutes: number | null;
  content: string;
}
