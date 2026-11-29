import {
  Column,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm'

export type AttemptStatus
  = | 'in_progress'
    | 'completed'
    | 'abandoned'

@Entity('quiz_attempts')
export class QuizAttempt {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string

  @Column({ name: 'quiz_version_id', type: 'uuid' })
  quizVersionId!: string

  @Column({
    type: 'varchar',
    length: 20,
    default: 'in_progress',
  })
  status!: AttemptStatus

  @Column({
    type: 'numeric',
    precision: 10,
    scale: 2,
    nullable: true,
  })
  score!: string | null

  @Column({
    name: 'max_score',
    type: 'numeric',
    precision: 10,
    scale: 2,
    nullable: true,
  })
  maxScore!: string | null

  @Column({
    name: 'score_percent',
    type: 'numeric',
    precision: 5,
    scale: 2,
    nullable: true,
  })
  scorePercent!: string | null

  @Column({
    name: 'is_passed',
    type: 'boolean',
    nullable: true,
  })
  isPassed!: boolean | null

  @Column({
    name: 'started_at',
    type: 'timestamptz',
    default: () => 'now()',
  })
  startedAt!: Date

  @Column({
    name: 'completed_at',
    type: 'timestamptz',
    nullable: true,
  })
  completedAt!: Date | null
}
