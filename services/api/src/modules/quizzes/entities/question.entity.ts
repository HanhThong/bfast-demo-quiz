import { Column, Entity, Index, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn, type Relation } from 'typeorm'
import { Image } from '../../images/entities/image.entity.js'
import type { RichText } from '../domain/rich-text.js'
import { AnswerOption } from './answer-option.entity.js'
import { Quiz } from './quiz.entity.js'

@Entity('questions')
@Index('questions_quiz_idx', ['quizId', 'position'])
@Index('questions_image_idx', ['imageId'], { where: 'image_id IS NOT NULL' })
export class Question {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'questions_pkey' })
  id!: string

  @Column('uuid', { name: 'quiz_id' })
  quizId!: string

  @ManyToOne(() => Quiz, (quiz) => quiz.questions, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'quiz_id', foreignKeyConstraintName: 'questions_quiz_id_fkey' })
  quiz?: Relation<Quiz>

  @Column('integer')
  position!: number

  /** Always the plain text of `content`, written with it on every save. */
  @Column('text')
  text!: string

  @Column('jsonb')
  content!: RichText

  @Column('uuid', { name: 'image_id', nullable: true })
  imageId!: string | null

  @ManyToOne(() => Image, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'image_id', foreignKeyConstraintName: 'questions_image_id_fkey' })
  image?: Relation<Image> | null

  @OneToMany(() => AnswerOption, (option) => option.question, { cascade: ['insert'] })
  options?: Relation<AnswerOption>[]
}
