import {
  Column,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm'

@Entity('attempt_answers')
export class AttemptAnswer {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ name: 'attempt_id', type: 'uuid' })
  attemptId!: string

  @Column({
    name: 'quiz_version_id',
    type: 'uuid',
  })
  quizVersionId!: string

  @Column({
    name: 'question_version_id',
    type: 'uuid',
  })
  questionVersionId!: string

  @Column({
    name: 'is_correct',
    type: 'boolean',
    nullable: true,
  })
  isCorrect!: boolean | null

  @Column({
    name: 'awarded_points',
    type: 'numeric',
    precision: 8,
    scale: 2,
    nullable: true,
  })
  awardedPoints!: string | null

  @Column({
    name: 'answered_at',
    type: 'timestamptz',
    default: () => 'now()',
  })
  answeredAt!: Date
}
