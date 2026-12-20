import { afterEach, describe, expect, it, vi } from 'vitest'
import { proxyToApi } from './api-proxy'
import worker from './index'

const API = 'https://api.example.com'

afterEach(() => vi.unstubAllGlobals())

function stubFetch() {
  const fetchMock = vi.fn(async () => new Response('ok', { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('배포 /api 프록시', () => {
  it('경로·쿼리를 그대로 백엔드 주소로 넘기고 Origin을 지운다', async () => {
    const fetchMock = stubFetch()
    await proxyToApi(
      new Request('https://edgl.example.com/api/contents?tab=festival&size=20', {
        headers: { origin: 'https://edgl.example.com', authorization: 'Bearer t', cookie: 'a=1' },
      }),
      API,
    )
    const [target, init] = fetchMock.mock.calls[0] as unknown as [URL, RequestInit]
    expect(target.toString()).toBe(`${API}/api/contents?tab=festival&size=20`)
    const headers = init.headers as Headers
    expect(headers.get('origin')).toBeNull()
    expect(headers.get('authorization')).toBe('Bearer t')
    expect(headers.get('cookie')).toBe('a=1')
    expect(init.body).toBeUndefined()
    expect(init.redirect).toBe('manual')
  })

  it('POST 본문을 그대로 넘긴다', async () => {
    const fetchMock = stubFetch()
    await proxyToApi(
      new Request('https://edgl.example.com/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{"email":"a@b.c"}',
      }),
      API,
    )
    const [, init] = fetchMock.mock.calls[0] as unknown as [URL, RequestInit]
    expect(init.method).toBe('POST')
    expect(new TextDecoder().decode(init.body as ArrayBuffer)).toBe('{"email":"a@b.c"}')
  })

  it('진입점은 /api만 백엔드로, 나머지는 정적 파일로 보낸다', async () => {
    const fetchMock = stubFetch()
    const assets = vi.fn(async () => new Response('<html>'))
    const env = { API_ORIGIN: API, ASSETS: { fetch: assets } }
    await worker.fetch(new Request('https://edgl.example.com/api/members/me'), env)
    await worker.fetch(new Request('https://edgl.example.com/explore?tab=place'), env)
    await worker.fetch(new Request('https://edgl.example.com/apiary'), env)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(assets).toHaveBeenCalledTimes(2)
  })
})
