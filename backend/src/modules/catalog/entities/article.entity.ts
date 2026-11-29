import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm'

import { Chapter } from './chapter.entity.js'

export type ArticleStatus
  = | 'draft'
    | 'published'
    | 'archived'

@Entity('articles')
@Unique(['chapterId', 'slug'])
export class Article {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ name: 'chapter_id', type: 'uuid' })
  chapterId!: string

  @Column({ type: 'varchar', length: 120 })
  slug!: string

  @Column({ type: 'varchar', length: 240 })
  title!: string

  @Column({ type: 'text', nullable: true })
  summary!: string | null

  @Column({
    name: 'content_path',
    type: 'text',
    unique: true,
  })
  contentPath!: string

  @Column({
    name: 'content_revision',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  contentRevision!: string | null

  @Column({ type: 'integer', default: 0 })
  position!: number

  @Column({
    name: 'estimated_read_minutes',
    type: 'smallint',
    nullable: true,
  })
  estimatedReadMinutes!: number | null

  @Column({
    type: 'varchar',
    length: 20,
    default: 'draft',
  })
  status!: ArticleStatus

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
    default: () => 'now()',
  })
  createdAt!: Date

  @UpdateDateColumn({
    name: 'updated_at',
    type: 'timestamptz',
    default: () => 'now()',
  })
  updatedAt!: Date

  @ManyToOne(() => Chapter, chapter => chapter.articles, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'chapter_id' })
  chapter!: Chapter
}
