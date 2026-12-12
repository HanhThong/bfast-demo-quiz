import { ApiProperty, ApiPropertyOptional, ApiSchema } from '@nestjs/swagger'
import { MAX_PARAGRAPHS, RUN_SIZES, type RunSize } from '../domain/rich-text.js'

@ApiSchema({ name: 'Run' })
export class RunDto {
  @ApiProperty({ type: String, minLength: 1, description: 'Never empty.', example: 'Paris' })
  text!: string

  @ApiPropertyOptional({ type: Boolean, enum: [true], description: 'Absent or `true`.' })
  bold?: true

  @ApiPropertyOptional({ type: Boolean, enum: [true], description: 'Absent or `true`.' })
  italic?: true

  @ApiPropertyOptional({ type: Boolean, enum: [true], description: 'Absent or `true`.' })
  underline?: true

  @ApiPropertyOptional({
    enum: RUN_SIZES,
    enumName: 'RunSize',
    description: 'Absent is the normal size; the web draws `small`, `large` and `xlarge` at 0.875, 1.25 and 1.5 times it.',
  })
  size?: RunSize
}

@ApiSchema({ name: 'Paragraph' })
export class ParagraphDto {
  @ApiProperty({ type: () => RunDto, isArray: true, description: 'An empty list is an empty line.' })
  runs!: RunDto[]
}

@ApiSchema({
  name: 'RichText',
  description: "A question's formatted text. Only these keys exist (any other key, value or shape is `400 VALIDATION`), and the web renders it with React elements, never as HTML.",
})
export class RichTextDto {
  @ApiProperty({ type: () => ParagraphDto, isArray: true, maxItems: MAX_PARAGRAPHS })
  paragraphs!: ParagraphDto[]
}
