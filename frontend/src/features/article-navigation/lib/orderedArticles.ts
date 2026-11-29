import type { 
  VolumeDetails, 
  ArticleSummary, 
  Chapter 
} from "@/shared/types/catalog/types";

export function orderedArticles(
  volume: VolumeDetails,
): ArticleSummary[] {
  const result: ArticleSummary[] = [];

  function visitChapters(
    chapters: Chapter[],
    parentId: string | null,
  ) {
    const children = chapters
      .filter((chapter) => chapter.parentId === parentId)
      .sort((a, b) => a.position - b.position);

    for (const chapter of children) {
      result.push(
        ...[...chapter.articles].sort(
          (a, b) => a.position - b.position,
        ),
      );

      visitChapters(chapters, chapter.id);
    }
  }

  for (const section of [...volume.sections].sort(
    (a, b) => a.position - b.position,
  )) {
    visitChapters(section.chapters, null);
  }

  return result;
}
