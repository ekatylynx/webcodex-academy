import type { Relation } from 'typeorm'

import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm'

import { QuestionVersion } from './question-version.entity.js'
import { QuizVersion } from './quiz-version.entity.js'

@Entity('quiz_version_questions')
export class QuizVersionQuestion {
  @PrimaryColumn({
    name: 'quiz_version_id',
    type: 'uuid',
  })
  quizVersionId!: string

  @PrimaryColumn({
    name: 'question_version_id',
    type: 'uuid',
  })
  questionVersionId!: string

  @Column({ type: 'integer' })
  position!: number

  @Column({
    type: 'numeric',
    precision: 8,
    scale: 2,
    default: 1,
  })
  points!: string

  @ManyToOne(
    () => QuizVersion,
    version => version.questions,
    {
      nullable: false,
      onDelete: 'RESTRICT',
    },
  )
  @JoinColumn({ name: 'quiz_version_id' })
  quizVersion!: Relation<QuizVersion>

  @ManyToOne(() => QuestionVersion, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'question_version_id' })
  questionVersion!: Relation<QuestionVersion>
}
