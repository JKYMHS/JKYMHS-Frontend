import { env } from '@/shared/config/env'

/**
 * 구글 인가 화면으로 보내고, 콜백에서 state를 확인한다 (TRD 4.4).
 * state·목적·복귀 주소는 페이지를 벗어나도 남아야 해서 sessionStorage에 둔다 (토큰이 아님)
 */
export type OAuthPurpose = 'login' | 'link' | 'calendar' | 'withdraw'
type Saved = { state: string; purpose: OAuthPurpose; returnTo?: string }

const KEY = 'edgl:oauth'
const LOGIN_SCOPE = 'openid email profile'
const CALENDAR_SCOPE =
  'https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.calendarlist.readonly'

export function redirectUriOf(purpose: OAuthPurpose) {
  return purpose === 'calendar' ? env.googleCalendarRedirectUri : env.googleRedirectUri
}

export function googleAuthUrl(purpose: OAuthPurpose, returnTo?: string) {
  const state = crypto.randomUUID()
  const saved: Saved = { state, purpose, returnTo }
  sessionStorage.setItem(KEY, JSON.stringify(saved))
  const params = new URLSearchParams({
    client_id: env.googleClientId,
    redirect_uri: redirectUriOf(purpose),
    response_type: 'code',
    scope: purpose === 'calendar' ? CALENDAR_SCOPE : LOGIN_SCOPE,
    state,
    ...(purpose === 'calendar' ? { access_type: 'offline', prompt: 'consent' } : {}),
  })
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`
}

export function startGoogleAuth(purpose: OAuthPurpose, returnTo?: string) {
  window.location.assign(googleAuthUrl(purpose, returnTo))
}

/** 콜백의 state가 보낸 것과 같으면 저장해 둔 목적을 돌려주고 지운다. 다르면 undefined */
export function consumeOAuthState(state: string | null): Omit<Saved, 'state'> | undefined {
  const raw = sessionStorage.getItem(KEY)
  sessionStorage.removeItem(KEY)
  if (!raw || !state) return undefined
  try {
    const saved = JSON.parse(raw) as Saved
    return saved.state === state ? { purpose: saved.purpose, returnTo: saved.returnTo } : undefined
  } catch {
    return undefined
  }
}
