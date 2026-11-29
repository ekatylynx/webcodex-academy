
import { apiGet } from "@/shared/api/client";

import type {
  Volume,
  VolumeDetails,
  ArticleDetails,
} from "@/shared/types/catalog/types";

export const catalogApi = {
  getVolumes(signal?: AbortSignal) {
    return apiGet<Volume[]>("/volumes", signal);
  },

  getVolume(slug: string, signal?: AbortSignal) {
    return apiGet<VolumeDetails>(
      `/volumes/${encodeURIComponent(slug)}`,
      signal,
    );
  },

  getArticle(id: string, signal?: AbortSignal) {
    return apiGet<ArticleDetails>(
      `/articles/${encodeURIComponent(id)}`,
      signal,
    );
  },
};
