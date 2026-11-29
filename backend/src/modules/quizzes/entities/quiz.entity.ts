import type { Relation } from 'typeorm'

import type {
  Difficulty,
  PublicationStatus,
} from '../quiz.types.js'
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm'

import { QuizCategory } from './quiz-category.entity.js'

@Entity('quizzes')
export class Quiz {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ type: 'varchar', length: 240 })
  title!: string

  @Column({ type: 'text', nullable: true })
  description!: string | null

  @Column({
    name: 'category_id',
    type: 'uuid',
    nullable: true,
  })
  categoryId!: string | null

  @Column({ type: 'smallint' })
  difficulty!: Difficulty

  @Column({
    type: 'varchar',
    length: 20,
    default: 'draft',
  })
  status!: PublicationStatus

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
  })
  createdAt!: Date

  @UpdateDateColumn({
    name: 'updated_at',
    type: 'timestamptz',
  })
  updatedAt!: Date

  @ManyToOne(() => QuizCategory, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'category_id' })
  category!: Relation<QuizCategory> | null
}
