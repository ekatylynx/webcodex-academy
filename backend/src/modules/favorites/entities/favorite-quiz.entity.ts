import {
  CreateDateColumn,
  Entity,
  PrimaryColumn,
} from 'typeorm'

@Entity('favorite_quizzes')
export class FavoriteQuiz {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId!: string

  @PrimaryColumn({ name: 'quiz_id', type: 'uuid' })
  quizId!: string

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
  })
  createdAt!: Date
}
