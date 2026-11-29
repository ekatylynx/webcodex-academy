import {
  Column,
  Entity,
  PrimaryColumn,
} from 'typeorm'

@Entity('article_quizzes')
export class ArticleQuiz {
  @PrimaryColumn({ name: 'article_id', type: 'uuid' })
  articleId!: string

  @PrimaryColumn({ name: 'quiz_id', type: 'uuid' })
  quizId!: string

  @Column({ type: 'integer', default: 0 })
  position!: number
}
