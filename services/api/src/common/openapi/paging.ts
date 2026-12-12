import { applyDecorators } from '@nestjs/common'
import { ApiQuery } from '@nestjs/swagger'
import { MAX_PAGE } from '../http/paging.js'

/** The `page` and `pageSize` query parameters, in that order (applyDecorators keeps it; stacked decorators reverse it). */
export const ApiPageQueries = (maxPageSize: number, defaultPageSize: number) =>
  applyDecorators(
    ApiQuery({ name: 'page', required: false, schema: { type: 'integer', minimum: 1, maximum: MAX_PAGE, default: 1 } }),
    ApiQuery({ name: 'pageSize', required: false, schema: { type: 'integer', minimum: 1, maximum: maxPageSize, default: defaultPageSize } }),
  )
