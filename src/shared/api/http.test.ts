import { http as mswHttp, HttpResponse } from 'msw'
import { server } from '@/mocks/server'
import { db } from '@/mocks/db/state'
import { api, reissue } from './http'
import { AppError } from './errors'
import { useSessionStore } from './session'

describe('API 클라이언트 (TRD 4.2, 5.3)', () => {
  it('액세스 토큰을 Authorization 헤더로 보낸다', async () => {
    const me = await api.get<{ email: string }>('/api/members/me')
    expect(me.email).toBe('minji@example.com')
  })

  it('401이면 재발급을 한 번만 하고, 기다리던 요청을 모두 다시 보낸다', async () => {
    useSessionStore.getState().signIn('expired-token')
    let reissueCount = 0
    server.events.on('request:start', ({ request }) => {
      if (request.url.endsWith('/api/auth/reissue')) reissueCount += 1
    })
    const [a, b] = await Promise.all([
      api.get<{ email: string }>('/api/members/me'),
      api.get<{ consents: unknown[] }>('/api/members/me/consents'),
    ])
    expect(a.email).toBe('minji@example.com')
    expect(b.consents).toHaveLength(6)
    expect(reissueCount).toBe(1)
    expect(useSessionStore.getState().accessToken).toBe('mock-access-token')
    server.events.removeAllListeners()
  })

  it('재발급도 실패하면 세션을 비우고 UNAUTHORIZED를 던진다', async () => {
    db.loggedIn = false
    await expect(api.get('/api/members/me')).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
    expect(useSessionStore.getState().status).toBe('guest')
  })

  it('로그인 실패의 401은 재발급하지 않고 서버 code와 message를 그대로 준다', async () => {
    const error = await api
      .post('/api/auth/login', { email: 'minji@example.com', password: 'wrong' })
      .catch((e: unknown) => e)
    expect(error).toBeInstanceOf(AppError)
    expect(error).toMatchObject({
      code: 'INVALID_CREDENTIALS',
      status: 401,
      message: '이메일 또는 비밀번호가 올바르지 않습니다.',
    })
  })

  it('본문에 code가 없으면 HTTP 상태로 code를 정한다', async () => {
    server.use(mswHttp.get('/api/regions', () => new HttpResponse('Bad Gateway', { status: 502 })))
    await expect(api.get('/api/regions')).rejects.toMatchObject({
      code: 'INTERNAL_SERVER_ERROR',
      status: 502,
    })
  })

  it('응답을 받지 못하면 NETWORK_ERROR다', async () => {
    server.use(mswHttp.get('/api/regions', () => HttpResponse.error()))
    await expect(api.get('/api/regions')).rejects.toMatchObject({ code: 'NETWORK_ERROR' })
  })

  it('앱 시작 시 재발급으로 세션을 복구한다', async () => {
    useSessionStore.getState().signOut()
    expect(await reissue()).toBe('mock-access-token')
    expect(useSessionStore.getState().status).toBe('authed')
  })

  it('비밀번호 틀림처럼 만료가 아닌 401은 다시 보내지 않는다', async () => {
    let sent = 0
    server.use(
      mswHttp.patch('/api/members/me/password', () => {
        sent += 1
        return HttpResponse.json(
          { code: 'INVALID_CURRENT_PASSWORD', message: '틀림', status: 401 },
          { status: 401 },
        )
      }),
    )
    await expect(api.patch('/api/members/me/password', {})).rejects.toMatchObject({
      code: 'INVALID_CURRENT_PASSWORD',
    })
    expect(sent).toBe(1)
  })
})
