import type { Relation } from 'typeorm'

import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm'
import { QuestionVersion } from './question-version.entity.js'

@Entity('answer_option_versions')
export class AnswerOptionVersion {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({
    name: 'question_version_id',
    type: 'uuid',
  })
  questionVersionId!: string

  @Column({ type: 'text' })
  content!: string

  @Column({
    name: 'is_correct',
    type: 'boolean',
    select: false,
  })
  isCorrect!: boolean

  @Column({ type: 'integer' })
  position!: number

  @ManyToOne(
    () => QuestionVersion,
    question => question.options,
    {
      nullable: false,
      onDelete: 'RESTRICT',
    },
  )
  @JoinColumn({ name: 'question_version_id' })
  questionVersion!: Relation<QuestionVersion>
}
