import type { Static } from '@sinclair/typebox'
import type {
  ArticleDetailsSchema,
  VolumeDetailsSchema,
  VolumeSchema,
} from './catalog.schemas.js'
import fs from 'node:fs/promises'
// import { Omit } from '@sinclair/typebox'

import matter from 'gray-matter'

import { In } from 'typeorm'
import { AppDataSource } from '../../db/data-source.js'

import { resolveArticlePath } from './content-path.js'

import { Article } from './entities/article.entity.js'
import { Chapter } from './entities/chapter.entity.js'
import { Section } from './entities/section.entity.js'

import { Volume } from './entities/volume.entity.js'

type VolumeDto = Static<typeof VolumeSchema>
type VolumeDetailsDto = Static<typeof VolumeDetailsSchema>

export class CatalogService {
  /**
   * Возвращает опубликованные тома в порядке отображения.
   */
  async getVolumes(): Promise<VolumeDto[]> {
    const volumes = await AppDataSource
      .getRepository(Volume)
      .find({
        where: { isPublished: true },
        order: { position: 'ASC', title: 'ASC' },
      })

    return volumes.map(volume => ({
      id: volume.id,
      slug: volume.slug,
      title: volume.title,
      description: volume.description,
    }))
  }

  /**
   * Возвращает опубликованный том и его доступные материалы.
   */
  async getVolumeBySlug(
    slug: string,
  ): Promise<VolumeDetailsDto | null> {
    const volume = await AppDataSource
      .getRepository(Volume)
      .findOneBy({
        slug,
        isPublished: true,
      })

    if (!volume) {
      return null
    }

    const sections = await AppDataSource
      .getRepository(Section)
      .find({
        where: {
          volumeId: volume.id,
          isPublished: true,
        },
        order: {
          position: 'ASC',
          title: 'ASC',
        },
      })

    const sectionIds = sections.map(s => s.id)

    if (sectionIds.length === 0) {
      return {
        id: volume.id,
        slug: volume.slug,
        title: volume.title,
        description: volume.description,
        sections: [],
      }
    }

    const chapters = await AppDataSource
      .getRepository(Chapter)
      .find({
        where: { sectionId: In(sectionIds) },
        order: {
          position: 'ASC',
          title: 'ASC',
        },
      })

    const chapterIds = chapters.map(c => c.id)

    const articles = chapterIds.length > 0
      ? await AppDataSource
          .getRepository(Article)
          .find({
            where: {
              chapterId: In(chapterIds),
              status: 'published',
            },
            order: {
              position: 'ASC',
              title: 'ASC',
            },
          })
      : []

    return {
      id: volume.id,
      slug: volume.slug,
      title: volume.title,
      description: volume.description,

      sections: sections.map(section => ({
        id: section.id,
        slug: section.slug,
        title: section.title,
        position: section.position,

        chapters: chapters
          .filter(chapter => chapter.sectionId === section.id)
          .map(chapter => ({
            id: chapter.id,
            parentId: chapter.parentId,
            slug: chapter.slug,
            title: chapter.title,
            position: chapter.position,

            articles: articles
              .filter(article => article.chapterId === chapter.id)
              .map(article => ({
                id: article.id,
                slug: article.slug,
                title: article.title,
                summary: article.summary,
                position: article.position,
                estimatedReadMinutes:
                  article.estimatedReadMinutes,
              })),
          })),
      })),
    }
  }

  /**
   * Возвращает опубликованную статью с Markdown-контентом.
   */
  async getArticleById(
    id: string,
  ): Promise<Static<typeof ArticleDetailsSchema> | null> {
    const article = await AppDataSource
      .getRepository(Article)
      .createQueryBuilder('article')
      .innerJoin(
        'article.chapter',
        'chapter',
      )
      .innerJoin(
        'chapter.section',
        'section',
      )
      .innerJoin(
        'section.volume',
        'volume',
      )
      .where('article.id = :id', { id })
      .andWhere('article.status = :status', {
        status: 'published',
      })
      .andWhere('section.isPublished = :published', {
        published: true,
      })
      .andWhere('volume.isPublished = :published', {
        published: true,
      })
      .getOne()

    if (!article) {
      return null
    }

    const filePath = resolveArticlePath(article.contentPath)
    const rawMarkdown = await fs.readFile(filePath, 'utf8')
    const { content } = matter(rawMarkdown)

    return {
      id: article.id,
      slug: article.slug,
      title: article.title,
      summary: article.summary,
      estimatedReadMinutes: article.estimatedReadMinutes,
      content,
    }
  }
}

export const catalogService = new CatalogService()
