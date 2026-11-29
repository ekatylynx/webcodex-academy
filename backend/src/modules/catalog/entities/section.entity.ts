import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm'

import { Chapter } from './chapter.entity.js'
import { Volume } from './volume.entity.js'

@Entity('sections')
@Unique(['volumeId', 'slug'])
export class Section {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({ name: 'volume_id', type: 'uuid' })
  volumeId!: string

  @Column({ type: 'varchar', length: 120 })
  slug!: string

  @Column({ type: 'varchar', length: 240 })
  title!: string

  @Column({ type: 'integer', default: 0 })
  position!: number

  @Column({
    name: 'is_published',
    type: 'boolean',
    default: false,
  })
  isPublished!: boolean

  @ManyToOne(() => Volume, volume => volume.sections, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'volume_id' })
  volume!: Volume

  @OneToMany(() => Chapter, chapter => chapter.section)
  chapters!: Chapter[]
}
