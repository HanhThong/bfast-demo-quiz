import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn, type Relation } from 'typeorm'
import { AnswerOption } from '../../quizzes/entities/answer-option.entity.js'
import { Question } from '../../quizzes/entities/question.entity.js'
import { Attempt } from './attempt.entity.js'

// The two foreign keys the primary key does not lead with: without an index, every question or option a quiz
// edit deletes makes Postgres scan the whole table for answers to cascade.
@Entity('attempt_answers')
@Index('attempt_answers_question_idx', ['questionId'])
@Index('attempt_answers_option_idx', ['optionId'])
export class AttemptAnswer {
  @PrimaryColumn('uuid', { name: 'attempt_id', primaryKeyConstraintName: 'attempt_answers_pkey' })
  attemptId!: string

  @PrimaryColumn('uuid', { name: 'option_id', primaryKeyConstraintName: 'attempt_answers_pkey' })
  optionId!: string

  @Column('uuid', { name: 'question_id' })
  questionId!: string

  @ManyToOne(() => Attempt, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'attempt_id', foreignKeyConstraintName: 'attempt_answers_attempt_id_fkey' })
  attempt?: Relation<Attempt>

  @ManyToOne(() => Question, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'question_id', foreignKeyConstraintName: 'attempt_answers_question_id_fkey' })
  question?: Relation<Question>

  @ManyToOne(() => AnswerOption, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'option_id', foreignKeyConstraintName: 'attempt_answers_option_id_fkey' })
  option?: Relation<AnswerOption>
}
