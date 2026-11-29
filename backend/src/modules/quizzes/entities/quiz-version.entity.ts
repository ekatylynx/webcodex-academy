import type { Relation } from 'typeorm'

import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm'

import { QuizVersionQuestion } from './quiz-version-question.entity.js'
import { Quiz } from './quiz.entity.js'

@Entity('quiz_versions')
export class QuizVersion {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ name: 'quiz_id', type: 'uuid' })
  quizId!: string

  @Column({ name: 'version_number', type: 'integer' })
  versionNumber!: number

  @Column({
    name: 'passing_score',
    type: 'numeric',
    precision: 5,
    scale: 2,
    default: 70,
  })
  passingScore!: string

  @Column({
    type: 'jsonb',
    default: () => '\'{}\'::jsonb',
  })
  settings!: Record<string, unknown>

  @Column({
    name: 'published_at',
    type: 'timestamptz',
    default: () => 'now()',
  })
  publishedAt!: Date

  @ManyToOne(() => Quiz, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'quiz_id' })
  quiz!: Relation<Quiz>

  @OneToMany(
    () => QuizVersionQuestion,
    item => item.quizVersion,
  )
  questions!: Relation<QuizVersionQuestion[]>
}
