import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { API, abcdQuestion, callApi, register, uploadImage, withDb } from './helpers.js'

const samplePng = () => readFile(new URL('../../seed-images/fraction-circle.png', import.meta.url))

const options = abcdQuestion('', 'B').options

describe('ST-2.7 Format questions and add an image', () => {
  it('TC-2.7.1.1 Formatted question content comes back exactly as saved', async () => {
    const { token } = await register()
    const content = {
      paragraphs: [
        {
          runs: [
            { text: 'Which planet is ' },
            { text: 'largest', bold: true },
            { text: ' in our solar system? ' },
            { text: '(by mass)', italic: true },
          ],
        },
        { runs: [] },
        { runs: [{ text: 'Choose ' }, { text: 'one', underline: true }, { text: ' answer.', size: 'large' }] },
      ],
    }
    const created = await callApi('POST', '/quizzes', { token, body: { title: 'Planets', questions: [{ content, options }] } })
    expect(created.status).toBe(201)

    const read = await callApi('GET', `/quizzes/${created.body.id}`, { token })
    expect(read.status).toBe(200)
    const question = read.body.questions[0]
    expect(question.content).toEqual(content)
    expect(question.text).toBe('Which planet is largest in our solar system? (by mass)\n\nChoose one answer.')
    expect(question.imageId).toBeNull()
    expect(created.body.questions[0].content).toEqual(content)
  })

  it('TC-2.7.2.1 An uploaded image is served back with its type', async () => {
    const { token } = await register()
    const bytes = await samplePng()
    const uploaded = await uploadImage(token, 'image/png', bytes)
    expect(uploaded.status).toBe(201)
    expect(Object.keys(uploaded.body)).toEqual(['id'])
    expect(uploaded.body.id).toMatch(/^[0-9a-f-]{36}$/)

    // No token needed: the id is the capability.
    const served = await fetch(`${API}/images/${uploaded.body.id}`)
    expect(served.status).toBe(200)
    expect(served.headers.get('content-type')).toBe('image/png')
    expect(served.headers.get('x-content-type-options')).toBe('nosniff')
    expect(served.headers.get('cache-control')).toBe('public, max-age=31536000, immutable')
    expect(served.headers.get('content-security-policy')).toBe("default-src 'none'")
    expect(Buffer.from(await served.arrayBuffer()).equals(bytes)).toBe(true)

    const created = await callApi('POST', '/quizzes', {
      token,
      body: { title: 'With an image', questions: [{ text: 'What part is shaded?', imageId: uploaded.body.id, options }] },
    })
    expect(created.status).toBe(201)
    expect(created.body.questions[0].imageId).toBe(uploaded.body.id)
    const preview = await callApi('GET', `/quizzes/${created.body.id}`)
    expect(preview.body.coverImageId).toBe(uploaded.body.id)
    const attempt = await callApi('POST', `/quizzes/${created.body.id}/attempts`, { body: { name: 'Sam' } })
    expect(attempt.body.quiz.questions[0].imageId).toBe(uploaded.body.id)
  })

  it("TC-2.7.2.3 A quiz cannot use another user's image", async () => {
    const a = await register('Teacher A')
    const b = await register('Teacher B')
    const uploaded = await uploadImage(a.token, 'image/png', await samplePng())
    expect(uploaded.status).toBe(201)

    const response = await callApi('POST', '/quizzes', {
      token: b.token,
      body: { title: "Someone else's image", questions: [{ text: 'Question 1', imageId: uploaded.body.id, options }] },
    })
    expect(response.status).toBe(400)
    expect(response.body).toEqual({ code: 'IMAGE_NOT_FOUND', question: 1 })

    const mine = await callApi('GET', '/quizzes/mine', { token: b.token })
    expect(mine.body).toEqual([])
  })

  it('TC-2.7.5.1 An account keeps 300 images, and one no question used for a day is cleared away', async () => {
    const session = await register()
    const bytes = await samplePng()
    const filled = await withDb(async (db) => {
      // 299 images, one of them a day and a minute old with no question showing it.
      await db.query(
        `INSERT INTO images (owner_id, content_type, bytes, created_at)
         SELECT $1, 'image/png', $2, CASE WHEN n = 1 THEN now() - interval '1 day 1 minute' ELSE now() END FROM generate_series(1, 299) AS n`,
        [session.user.id, bytes],
      )
      return true
    })
    if (filled === undefined) throw new Error('TC-2.7.5.1 needs the database: set DB_PORT or E2E_DATABASE_URL')

    expect((await uploadImage(session.token, 'image/png', bytes)).status).toBe(201)
    expect((await uploadImage(session.token, 'image/png', bytes)).status).toBe(201)
    const full = await uploadImage(session.token, 'image/png', bytes)
    expect(full.status).toBe(409)
    expect(full.body).toEqual({ code: 'IMAGE_QUOTA' })
    const kept = await withDb(async (db) => (await db.query('SELECT count(*)::int AS n FROM images WHERE owner_id = $1', [session.user.id])).rows[0].n)
    expect(kept).toBe(300)
  })

  it('TC-2.7.3.1 An SVG upload is refused', async () => {
    const { token } = await register()
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')
    const response = await uploadImage(token, 'image/svg+xml', svg)
    expect(response.status).toBe(400)
    expect(response.body).toEqual({ code: 'IMAGE_INVALID' })
  })

  it('TC-2.7.3.2 A text file sent as a PNG is refused', async () => {
    const { token } = await register()
    const text = new TextEncoder().encode('This is a text file, not a picture.\n')
    const response = await uploadImage(token, 'image/png', text)
    expect(response.status).toBe(400)
    expect(response.body).toEqual({ code: 'IMAGE_INVALID' })
  })

  it('TC-2.7.3.3 An image over 2 MB is refused', async () => {
    const { token } = await register()
    const bytes = new Uint8Array(2 * 1024 * 1024 + 1)
    bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    const response = await uploadImage(token, 'image/png', bytes)
    expect(response.status).toBe(413)
    expect(response.body).toEqual({ code: 'IMAGE_TOO_LARGE' })

    const atLimit = await uploadImage(token, 'image/png', bytes.subarray(0, 2 * 1024 * 1024))
    expect(atLimit.status).toBe(201)
  })

  it('TC-2.7.4.1 An unknown formatting key or size answers 400 VALIDATION', async () => {
    const { token } = await register()
    for (const run of [{ text: 'Red', color: 'red' }, { text: 'Huge', size: 'huge' }]) {
      const response = await callApi('POST', '/quizzes', {
        token,
        body: { title: 'Bad formatting', questions: [{ content: { paragraphs: [{ runs: [run] }] }, options }] },
      })
      expect(response.status, JSON.stringify(run)).toBe(400)
      expect(response.body).toEqual({ code: 'VALIDATION' })
    }
    const mine = await callApi('GET', '/quizzes/mine', { token })
    expect(mine.body).toEqual([])
  })
})
