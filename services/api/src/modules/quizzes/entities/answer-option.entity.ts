import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm'
import { Question } from './question.entity.js'

@Entity('options')
@Index('options_question_idx', ['questionId', 'position'])
export class AnswerOption {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'options_pkey' })
  id!: string

  @Column('uuid', { name: 'question_id' })
  questionId!: string

  @ManyToOne(() => Question, (question) => question.options, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'question_id', foreignKeyConstraintName: 'options_question_id_fkey' })
  question?: Relation<Question>

  @Column('integer')
  position!: number

  @Column('text')
  text!: string

  @Column('boolean', { default: false })
  correct!: boolean
}
