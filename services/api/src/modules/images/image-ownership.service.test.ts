import type { FindOperator, Repository } from 'typeorm'
import { describe, expect, it } from 'vitest'
import { ApiError } from '../../common/errors/api-error.js'
import type { Image } from './entities/image.entity.js'
import { ImageOwnership } from './image-ownership.service.js'

const ownershipOver = (owned: string[]) => {
  const calls: unknown[][] = []
  const queryable = {
    find: async ({ where }: { where: { ownerId: string; id: FindOperator<string[]> } }) => {
      const wanted = where.id.value
      calls.push([where.ownerId, wanted])
      return owned.filter((id) => wanted.includes(id)).map((id) => ({ id }))
    },
  } as unknown as Pick<Repository<Image>, 'find'>
  return { ownership: new ImageOwnership(queryable), calls }
}
const refusal = async (run: Promise<unknown>) => {
  try {
    await run
    return undefined
  } catch (error) {
    if (error instanceof ApiError) return error.body()
    throw error
  }
}

describe('assertOwnImages', () => {
  const mine = '11111111-1111-4111-8111-111111111111'
  const theirs = '22222222-2222-4222-8222-222222222222'
  it('passes questions without images without a query', async () => {
    const { ownership, calls } = ownershipOver([])
    await ownership.assertOwnImages('owner', [{ imageId: null }])
    expect(calls).toEqual([])
  })

  it('passes the owner\'s own images', async () => {
    const { ownership } = ownershipOver([mine])
    await expect(ownership.assertOwnImages('owner', [{ imageId: null }, { imageId: mine }, { imageId: mine.toUpperCase() }])).resolves.toBeUndefined()
  })

  it('names the first question whose image is someone else\'s, unknown or malformed', async () => {
    const { ownership } = ownershipOver([mine])
    expect(await refusal(ownership.assertOwnImages('owner', [{ imageId: mine }, { imageId: theirs }]))).toEqual({
      code: 'IMAGE_NOT_FOUND',
      question: 2,
    })
    expect(await refusal(ownership.assertOwnImages('owner', [{ imageId: 'not-a-uuid' }]))).toEqual({
      code: 'IMAGE_NOT_FOUND',
      question: 1,
    })
  })
})
