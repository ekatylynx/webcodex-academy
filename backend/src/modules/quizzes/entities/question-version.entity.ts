import type { Relation } from 'typeorm'

import type {
  Difficulty,
  QuestionType,
} from '../quiz.types.js'
import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm'

import { AnswerOptionVersion } from './answer-option-version.entity.js'
import { Question } from './question.entity.js'

@Entity('question_versions')
export class QuestionVersion {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ name: 'question_id', type: 'uuid' })
  questionId!: string

  @Column({ name: 'version_number', type: 'integer' })
  versionNumber!: number

  @Column({
    name: 'question_type',
    type: 'varchar',
    length: 20,
  })
  questionType!: QuestionType

  @Column({ type: 'text' })
  content!: string

  @Column({
    type: 'text',
    nullable: true,
    select: false,
  })
  explanation!: string | null

  @Column({ type: 'smallint' })
  difficulty!: Difficulty

  @Column({
    name: 'published_at',
    type: 'timestamptz',
    default: () => 'now()',
  })
  publishedAt!: Date

  @ManyToOne(() => Question, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'question_id' })
  question!: Relation<Question>

  @OneToMany(
    () => AnswerOptionVersion,
    option => option.questionVersion,
  )
  options!: Relation<AnswerOptionVersion[]>
}
