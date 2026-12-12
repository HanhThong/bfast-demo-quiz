// Players need no account: an attempt keeps the name they typed.
import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm'

@Entity('users')
// An email is taken whatever its case. An index on an expression is beyond what TypeORM can describe, so the
// migration creates it and the schema check leaves it alone (synchronize: false).
@Index('users_email_lower_key', { synchronize: false })
export class User {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'users_pkey' })
  id!: string

  @Column('text')
  email!: string

  @Column('text', { name: 'password_hash' })
  passwordHash!: string

  @Column('text', { name: 'display_name' })
  displayName!: string

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date
}
