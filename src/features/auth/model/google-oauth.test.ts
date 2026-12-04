import { consumeOAuthState, googleAuthUrl } from './google-oauth'

describe('구글 OAuth state (TRD 4.4)', () => {
  it('보낸 state와 같으면 목적·복귀 주소를 돌려주고 한 번만 쓴다', () => {
    const url = new URL(googleAuthUrl('login', '/trips'))
    const state = url.searchParams.get('state')
    expect(url.searchParams.get('scope')).toBe('openid email profile')
    expect(consumeOAuthState(state)).toEqual({ purpose: 'login', returnTo: '/trips' })
    expect(consumeOAuthState(state)).toBeUndefined()
  })

  it('state가 다르면 버린다', () => {
    googleAuthUrl('login')
    expect(consumeOAuthState('forged')).toBeUndefined()
  })

  it('캘린더 연동은 캘린더 권한과 오프라인 접근을 요청한다', () => {
    const url = new URL(googleAuthUrl('calendar'))
    expect(url.searchParams.get('scope')).toContain('calendar.events')
    expect(url.searchParams.get('access_type')).toBe('offline')
    expect(url.searchParams.get('prompt')).toBe('consent')
  })
})
