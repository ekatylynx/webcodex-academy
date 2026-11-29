import {
  Column,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm'

import { Section } from './section.entity.js'

@Entity('volumes')
export class Volume {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ type: 'varchar', length: 120, unique: true })
  slug!: string

  @Column({ type: 'varchar', length: 240 })
  title!: string

  @Column({ type: 'text', nullable: true })
  description!: string | null

  @Column({ type: 'integer', default: 0 })
  position!: number

  @Column({
    name: 'is_published',
    type: 'boolean',
    default: false,
  })
  isPublished!: boolean

  @OneToMany(() => Section, section => section.volume)
  sections!: Section[]
}
