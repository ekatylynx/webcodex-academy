import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm'

import { Article } from './article.entity.js'
import { Section } from './section.entity.js'

@Entity('chapters')
export class Chapter {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ name: 'section_id', type: 'uuid' })
  sectionId!: string

  @Column({
    name: 'parent_id',
    type: 'uuid',
    nullable: true,
  })
  parentId!: string | null

  @Column({ type: 'varchar', length: 120 })
  slug!: string

  @Column({ type: 'varchar', length: 240 })
  title!: string

  @Column({ type: 'integer', default: 0 })
  position!: number

  @ManyToOne(() => Section, section => section.chapters, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'section_id' })
  section!: Section

  @ManyToOne(() => Chapter, chapter => chapter.children, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn([
    { name: 'parent_id', referencedColumnName: 'id' },
    { name: 'section_id', referencedColumnName: 'sectionId' },
  ])
  parent!: Chapter | null

  @OneToMany(() => Chapter, chapter => chapter.parent)
  children!: Chapter[]

  @OneToMany(() => Article, article => article.chapter)
  articles!: Article[]
}
