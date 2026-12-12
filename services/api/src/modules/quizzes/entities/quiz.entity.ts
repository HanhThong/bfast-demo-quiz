import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  type Relation,
} from 'typeorm'
import { Attempt } from '../../attempts/entities/attempt.entity.js'
import { User } from '../../auth/entities/user.entity.js'
import type { Topic } from '../domain/topics.js'
import { Question } from './question.entity.js'

export type Visibility = 'public' | 'private'

@Entity('quizzes')
@Check('quizzes_visibility_check', "visibility IN ('public', 'private')")
@Check('quizzes_pin_check', "pin ~ '^[0-9]{6}$'")
@Check('quizzes_time_limit_seconds_check', 'time_limit_seconds BETWEEN 10 AND 3600')
@Check('quizzes_topic_check', "topic IN ('general', 'math', 'science', 'geography', 'history', 'languages')")
// The home page's list: public quizzes newest first, of every topic or of one. TypeORM cannot describe a DESC
// column in an index, so the migration creates them and the schema check leaves them alone.
@Index('quizzes_public_newest_idx', { synchronize: false })
@Index('quizzes_public_topic_newest_idx', { synchronize: false })
export class Quiz {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'quizzes_pkey' })
  id!: string

  @Index('quizzes_owner_idx')
  @Column('uuid', { name: 'owner_id' })
  ownerId!: string

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'owner_id', foreignKeyConstraintName: 'quizzes_owner_id_fkey' })
  owner?: Relation<User>

  @Column('text')
  title!: string

  @Column('text', { default: '' })
  description!: string

  @Column('text', { default: 'public' })
  visibility!: Visibility

  /** A public quiz has no PIN, and NULLs are distinct. */
  @Index('quizzes_pin_key', { unique: true })
  @Column('text', { nullable: true })
  pin!: string | null

  @Column('integer', { name: 'time_limit_seconds', nullable: true })
  timeLimitSeconds!: number | null

  /** One of TOPICS (domain/topics.ts). Indexed: the home page groups public quizzes by it. */
  @Index('quizzes_topic_idx')
  @Column('text', { default: 'general' })
  topic!: Topic

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date

  @OneToMany(() => Question, (question) => question.quiz, { cascade: ['insert'] })
  questions?: Relation<Question>[]

  @OneToMany(() => Attempt, (attempt) => attempt.quiz)
  attempts?: Relation<Attempt>[]
}
