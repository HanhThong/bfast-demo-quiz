import { vi } from 'vitest'

export type SeenRequest = {
  method: string
  path: string
  search: URLSearchParams
  /** Parsed when JSON; otherwise the raw bytes (an image upload). */
  body: unknown
  contentType: string | null
  authorization: string | null
  joinToken: string | null
}

export type Reply = { status: number; body?: unknown }
type Route = Reply | ((request: SeenRequest, params: Record<string, string>) => Reply)

/**
 * Routes are keyed `"METHOD /api/path"`, `:name` matching one segment (`"GET /api/quizzes/:id"`). A
 * request no route answers gets 599, so a test sees it as an error rather than hanging.
 */
export function mockApi(routes: Record<string, Route>): SeenRequest[] {
  const seen: SeenRequest[] = []
  const patterns = Object.entries(routes).map(([key, route]) => {
    const [method, path] = key.split(' ') as [string, string]
    const names: string[] = []
    const source = path.replace(/:([a-zA-Z]+)/g, (_match, name: string) => {
      names.push(name)
      return '([^/]+)'
    })
    return { method, exact: !path.includes(':'), regex: new RegExp(`^${source}$`), names, route }
  })
  patterns.sort((a, b) => Number(b.exact) - Number(a.exact))

  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = input instanceof Request ? input : new Request(input, init)
      const url = new URL(request.url)
      const contentType = request.headers.get('Content-Type')
      const bytes = new Uint8Array(await request.arrayBuffer())
      const text = new TextDecoder().decode(bytes)
      const json = contentType === null || contentType.includes('json')
      const seenRequest: SeenRequest = {
        method: request.method,
        path: url.pathname,
        search: url.searchParams,
        body: bytes.length === 0 ? undefined : json ? (JSON.parse(text) as unknown) : bytes,
        contentType,
        authorization: request.headers.get('Authorization'),
        joinToken: request.headers.get('X-Join-Token'),
      }
      seen.push(seenRequest)
      for (const pattern of patterns) {
        if (pattern.method !== request.method) continue
        const found = pattern.regex.exec(url.pathname)
        if (found === null) continue
        const params = Object.fromEntries(pattern.names.map((name, index) => [name, decodeURIComponent(found[index + 1] ?? '')]))
        const reply = typeof pattern.route === 'function' ? pattern.route(seenRequest, params) : pattern.route
        return new Response(reply.status === 204 || reply.body === undefined ? null : JSON.stringify(reply.body), {
          status: reply.status,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      return new Response(JSON.stringify({ code: 'NO_ROUTE_IN_TEST' }), { status: 599 })
    }),
  )
  return seen
}

export const requestsTo = (seen: SeenRequest[], method: string, path: string) => seen.filter((request) => request.method === method && request.path === path)
