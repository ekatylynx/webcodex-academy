import { Type } from '@sinclair/typebox'

export const VolumeSchema = Type.Object({
  id: Type.String(),
  slug: Type.String(),
  title: Type.String(),
  description: Type.Union([Type.String(), Type.Null()]),
})

export const ArticleSchema = Type.Object({
  id: Type.String(),
  slug: Type.String(),
  title: Type.String(),
  summary: Type.Union([Type.String(), Type.Null()]),
  position: Type.Integer(),
  estimatedReadMinutes: Type.Union([
    Type.Integer(),
    Type.Null(),
  ]),
})

export const ChapterSchema = Type.Object({
  id: Type.String(),
  parentId: Type.Union([Type.String(), Type.Null()]),
  slug: Type.String(),
  title: Type.String(),
  position: Type.Integer(),
  articles: Type.Array(ArticleSchema),
})

export const SectionSchema = Type.Object({
  id: Type.String(),
  slug: Type.String(),
  title: Type.String(),
  position: Type.Integer(),
  chapters: Type.Array(ChapterSchema),
})

export const VolumeDetailsSchema = Type.Object({
  ...VolumeSchema.properties,
  sections: Type.Array(SectionSchema),
})

export const VolumeParamsSchema = Type.Object({
  slug: Type.String({
    minLength: 1,
    maxLength: 120,
    pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$',
  }),
})

export const ArticleParamsSchema = Type.Object({
  id: Type.String({ format: 'uuid' }),
})

export const ArticleDetailsSchema = Type.Object({
  id: Type.String(),
  slug: Type.String(),
  title: Type.String(),
  summary: Type.Union([Type.String(), Type.Null()]),
  estimatedReadMinutes: Type.Union([
    Type.Integer(),
    Type.Null(),
  ]),
  content: Type.String(),
})

export const ErrorSchema = Type.Object({
  error: Type.String(),
})
