import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm'

import { Article } from '../../catalog/entities/article.entity.js'
import { User } from '../../user/entities/user.entity.js'

export type ArticleProgressStatus
  = | 'in_progress'
    | 'completed'

@Entity('user_article_progress')
export class ArticleProgress {
  @PrimaryColumn({
    name: 'user_id',
    type: 'uuid',
  })
  userId!: string

  @PrimaryColumn({
    name: 'article_id',
    type: 'uuid',
  })
  articleId!: string

  @Column({
    type: 'varchar',
    length: 20,
    default: 'in_progress',
  })
  status!: ArticleProgressStatus

  @Column({
    name: 'started_at',
    type: 'timestamptz',
    default: () => 'now()',
  })
  startedAt!: Date

  @Column({
    name: 'last_viewed_at',
    type: 'timestamptz',
    default: () => 'now()',
  })
  lastViewedAt!: Date

  @Column({
    name: 'completed_at',
    type: 'timestamptz',
    nullable: true,
  })
  completedAt!: Date | null

  @Column({
    name: 'last_anchor',
    type: 'varchar',
    length: 240,
    nullable: true,
  })
  lastAnchor!: string | null

  @ManyToOne(() => User, {
    onDelete: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({ name: 'user_id' })
  user!: User

  @ManyToOne(() => Article, {
    onDelete: 'RESTRICT',
    nullable: false,
  })
  @JoinColumn({ name: 'article_id' })
  article!: Article
}
