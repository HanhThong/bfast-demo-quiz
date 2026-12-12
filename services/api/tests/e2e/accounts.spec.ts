import { describe, expect, it } from 'vitest'
import { API, callApi, PASSWORD, randomEmail, register } from './helpers.js'

describe('ST-1.1 Register with email', () => {
  it('TC-1.1.1.1 Registering a taken email answers 409', async () => {
    const email = randomEmail('lena')
    const first = await register('Lena', email)

    const again = await callApi('POST', '/auth/register', { body: { email, password: 'other12345', displayName: 'Lena 2' } })
    expect(again.status).toBe(409)
    expect(again.body).toEqual({ code: 'EMAIL_TAKEN' })

    // Still one account with that email: the first password signs in as the first user, the second does not.
    const login = await callApi('POST', '/auth/login', { body: { email, password: PASSWORD } })
    expect(login.status).toBe(200)
    expect(login.body.user.id).toBe(first.user.id)
    expect((await callApi('POST', '/auth/login', { body: { email, password: 'other12345' } })).status).toBe(401)
  })

  it('TC-1.1.1.2 An email differing only in case is still taken', async () => {
    const email = randomEmail('lena')
    await register('Lena', email)
    const shouted = email.replace('lena', 'Lena').replace('example.com', 'Example.COM')

    const again = await callApi('POST', '/auth/register', { body: { email: shouted, password: PASSWORD, displayName: 'Lena' } })
    expect(again.status).toBe(409)
    expect(again.body).toEqual({ code: 'EMAIL_TAKEN' })
  })

  it('TC-1.1.2.1 A 7-character password is refused', async () => {
    const response = await callApi('POST', '/auth/register', {
      body: { email: randomEmail(), password: 'abc1234', displayName: 'Lena' },
    })
    expect(response.status).toBe(400)
    expect(response.body).toEqual({ code: 'PASSWORD_TOO_SHORT' })
  })

  it('TC-1.1.2.2 A password with no digit is refused', async () => {
    const response = await callApi('POST', '/auth/register', {
      body: { email: randomEmail(), password: 'abcdefgh', displayName: 'Lena' },
    })
    expect(response.status).toBe(400)
    expect(response.body).toEqual({ code: 'PASSWORD_NEEDS_DIGIT' })
  })

  it('TC-1.1.4.1 A 1-character display name answers 400 INVALID_DISPLAY_NAME', async () => {
    const email = randomEmail()
    const response = await callApi('POST', '/auth/register', { body: { email, password: PASSWORD, displayName: ' A ' } })
    expect(response.status).toBe(400)
    expect(response.body).toEqual({ code: 'INVALID_DISPLAY_NAME' })

    // No account was made: the email cannot sign in, and is still free to register.
    expect((await callApi('POST', '/auth/login', { body: { email, password: PASSWORD } })).status).toBe(401)
    expect((await callApi('POST', '/auth/register', { body: { email, password: PASSWORD, displayName: 'Al' } })).status).toBe(201)
  })
})

describe('ST-1.2 Sign in', () => {
  it('TC-1.2.1.2 An unregistered email answers the same 401 as a wrong password', async () => {
    const known = await register('Lena')
    const unknown = await callApi('POST', '/auth/login', { body: { email: randomEmail('nobody'), password: PASSWORD } })
    const wrong = await callApi('POST', '/auth/login', { body: { email: known.user.email, password: 'wrongpass1' } })

    expect(unknown.status).toBe(401)
    expect(unknown.body).toEqual({ code: 'INVALID_CREDENTIALS' })
    expect(wrong.status).toBe(unknown.status)
    expect(wrong.body).toEqual(unknown.body)
  })
})

const requestToken = async (body: string, contentType = 'application/x-www-form-urlencoded') => {
  const response = await fetch(`${API}/auth/token`, { method: 'POST', headers: { 'content-type': contentType }, body })
  return { status: response.status, headers: response.headers, body: (await response.json()) as Record<string, unknown> }
}
const form = (fields: Record<string, string>) => new URLSearchParams(fields).toString()

describe('POST /auth/token, the OAuth2 password grant', () => {
  it("answers a session token that opens the account's routes", async () => {
    const lena = await register('Lena')
    const response = await requestToken(form({ grant_type: 'password', username: lena.user.email, password: PASSWORD }))

    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(response.body).toEqual({ access_token: expect.any(String), token_type: 'Bearer', expires_in: 7 * 24 * 60 * 60 })
    const mine = await callApi('GET', '/quizzes/mine', { token: response.body.access_token as string })
    expect(mine.status).toBe(200)
  })

  it('answers the same 401 as POST /auth/login for a wrong password or an unknown email', async () => {
    const lena = await register('Lena')
    const wrong = await requestToken(form({ grant_type: 'password', username: lena.user.email, password: 'wrongpass1' }))
    const unknown = await requestToken(form({ grant_type: 'password', username: randomEmail('nobody'), password: PASSWORD }))

    expect(wrong.status).toBe(401)
    expect(wrong.body).toEqual({ code: 'INVALID_CREDENTIALS' })
    expect(unknown.status).toBe(401)
    expect(unknown.body).toEqual(wrong.body)
  })

  it('refuses another grant, and a body that is not form-encoded', async () => {
    const lena = await register('Lena')
    const clientGrant = await requestToken(form({ grant_type: 'client_credentials', username: lena.user.email, password: PASSWORD }))
    const json = await requestToken(JSON.stringify({ grant_type: 'password', username: lena.user.email, password: PASSWORD }), 'application/json')

    expect(clientGrant.status).toBe(400)
    expect(clientGrant.body).toEqual({ code: 'VALIDATION' })
    expect(json.status).toBe(400)
    expect(json.body).toEqual({ code: 'VALIDATION' })
  })
})
