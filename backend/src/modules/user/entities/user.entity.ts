import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm'

@Entity('users')
@Unique(['authProvider', 'authSubject'])
export class User {
  @PrimaryGeneratedColumn('uuid')
  id!: string

  @Column({
    name: 'auth_provider',
    type: 'text',
    default: 'yandex',
  })
  authProvider!: string

  @Column({
    name: 'auth_subject',
    type: 'text',
  })
  authSubject!: string

  @Column({
    name: 'display_name',
    type: 'varchar',
    length: 160,
    nullable: true,
  })
  displayName!: string | null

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
}
