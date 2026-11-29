import {
  Entity,
  PrimaryColumn,
} from 'typeorm'

@Entity('attempt_answer_options')
export class AttemptAnswerOption {
  @PrimaryColumn({
    name: 'attempt_answer_id',
    type: 'uuid',
  })
  attemptAnswerId!: string

  @PrimaryColumn({
    name: 'question_version_id',
    type: 'uuid',
  })
  questionVersionId!: string

  @PrimaryColumn({
    name: 'answer_option_version_id',
    type: 'uuid',
  })
  answerOptionVersionId!: string
}
