
import { apiGet } from "../../shared/api/client";

export type RecommendationKind =
  | "review"
  | "practice"
  | "advance"
  | "diagnostic";

export interface LearningRecommendation {
  id: string;
  kind: RecommendationKind;
  title: string;
  reason: string;
  lastScorePercent: number | null;
  targetHref: string;
  actionLabel: string;
}

export const recommendationsApi = {
  getAll(signal?: AbortSignal) {
    return apiGet<LearningRecommendation[]>(
      "/me/recommendations",
      signal,
    );
  },
};
