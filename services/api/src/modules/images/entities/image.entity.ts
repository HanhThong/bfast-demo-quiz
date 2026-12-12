import { Check, Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation } from 'typeorm'
import { User } from '../../auth/entities/user.entity.js'

export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] as const
export type ImageType = (typeof IMAGE_TYPES)[number]

@Entity('images')
@Check('images_content_type_check', "content_type IN ('image/png', 'image/jpeg', 'image/webp', 'image/gif')")
export class Image {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'images_pkey' })
  id!: string

  @Index('images_owner_idx')
  @Column('uuid', { name: 'owner_id' })
  ownerId!: string

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'owner_id', foreignKeyConstraintName: 'images_owner_id_fkey' })
  owner?: Relation<User>

  @Column('text', { name: 'content_type' })
  contentType!: ImageType

  @Column('bytea')
  bytes!: Buffer

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date
}
