import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm'
import { User } from '../../auth/entities/user.entity.js'
import { Quiz } from '../../quizzes/entities/quiz.entity.js'

@Entity('attempts')
// The owner's list reads a quiz's submitted attempts newest first. TypeORM cannot describe a DESC column in an
// index, so the migration creates it and the schema check leaves it alone (synchronize: false).
@Index('attempts_quiz_idx', { synchronize: false })
export class Attempt {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'attempts_pkey' })
  id!: string

  @Column('uuid', { name: 'quiz_id' })
  quizId!: string

  @ManyToOne(() => Quiz, (quiz) => quiz.attempts, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'quiz_id', foreignKeyConstraintName: 'attempts_quiz_id_fkey' })
  quiz?: Relation<Quiz>

  /** Null for a guest, and once the player's account is deleted. */
  @Column('uuid', { name: 'user_id', nullable: true })
  userId!: string | null

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'user_id', foreignKeyConstraintName: 'attempts_user_id_fkey' })
  user?: Relation<User> | null

  @Column('text')
  name!: string

  @Column('boolean', { name: 'is_guest' })
  isGuest!: boolean

  @Column('timestamptz', { name: 'started_at' })
  startedAt!: Date

  @Column('timestamptz', { nullable: true })
  deadline!: Date | null

  @Column('timestamptz', { name: 'submitted_at', nullable: true })
  submittedAt!: Date | null

  @Column('integer', { nullable: true })
  score!: number | null

  @Column('integer', { nullable: true })
  total!: number | null

  @Column('boolean', { name: 'timed_out', default: false })
  timedOut!: boolean
}
