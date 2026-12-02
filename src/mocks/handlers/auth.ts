import { http, HttpResponse } from 'msw'
import type {
  GoogleLoginRequest,
  LoginRequest,
  PasswordChangeRequest,
  SignupRequest,
} from '@/features/auth/api/types'
import { db } from '../db/state'
import { fail, failWith, MOCK_ACCESS_TOKEN, requireAuth } from './utils'

/** 목업 계정: minji@example.com / tripseoulgo1. google@example.com은 구글 전용 계정 */
const signIn = () => {
  db.loggedIn = true
  return { accessToken: MOCK_ACCESS_TOKEN, onboardingStatus: db.member.onboardingStatus }
}

export const authHandlers = [
  // 목업 인증 코드는 항상 482913
  http.post('/api/auth/email/send', async ({ request }) => {
    const body = (await request.json()) as { email: string; purpose: string }
    if (body.purpose === 'SIGNUP' && body.email === db.member.email) {
      return fail(409, 'EMAIL_ALREADY_EXISTS', '이미 가입된 이메일입니다.')
    }
    db.verifyAttempts = 0
    return HttpResponse.json({ expiresIn: 300, resendAfter: 60 })
  }),
  http.post('/api/auth/email/verify', async ({ request }) => {
    const body = (await request.json()) as { code: string }
    if (body.code !== '482913') {
      db.verifyAttempts += 1
      if (db.verifyAttempts >= 5) {
        return fail(
          410,
          'VERIFICATION_CODE_EXPIRED',
          '인증 코드가 만료되었습니다. 다시 요청해주세요.',
        )
      }
      return failWith(
        400,
        'VERIFICATION_CODE_MISMATCH',
        '인증 코드가 일치하지 않습니다.',
        `남은 시도 횟수: ${5 - db.verifyAttempts}`,
      )
    }
    return HttpResponse.json({ verificationToken: 'mock-verification', expiresIn: 600 })
  }),
  http.post('/api/auth/signup', async ({ request }) => {
    const body = (await request.json()) as SignupRequest
    if (body.email === db.member.email) {
      return fail(409, 'EMAIL_ALREADY_EXISTS', '이미 가입된 이메일입니다.')
    }
    db.member = { ...db.member, email: body.email, onboardingStatus: 'NOT_STARTED' }
    db.password = body.password
    db.consents = {
      ...db.consents,
      LOCATION: body.consents.location ?? false,
      BEHAVIOR_DATA: body.consents.behaviorData,
      EMAIL_NOTIFICATION: body.consents.emailNotification,
    }
    return HttpResponse.json(signIn(), { status: 201 })
  }),
  http.post('/api/auth/login', async ({ request }) => {
    const body = (await request.json()) as LoginRequest
    if (body.email === 'google@example.com') {
      return fail(
        409,
        'GOOGLE_ONLY_ACCOUNT',
        '구글로 가입한 계정입니다. 구글 로그인을 이용해주세요.',
      )
    }
    if (body.email !== db.member.email || body.password !== db.password) {
      return fail(401, 'INVALID_CREDENTIALS', '이메일 또는 비밀번호가 올바르지 않습니다.')
    }
    return HttpResponse.json(signIn())
  }),
  http.post('/api/auth/reissue', () =>
    db.loggedIn
      ? HttpResponse.json({ accessToken: MOCK_ACCESS_TOKEN })
      : fail(401, 'INVALID_REFRESH_TOKEN', '다시 로그인해주세요.'),
  ),
  http.post('/api/auth/logout', () => {
    db.loggedIn = false
    return new HttpResponse(null, { status: 204 })
  }),
  http.post('/api/auth/password/reset', () => new HttpResponse(null, { status: 204 })),
  http.post('/api/auth/google', async ({ request }) => {
    const body = (await request.json()) as GoogleLoginRequest
    if (body.code === 'link') {
      return HttpResponse.json({
        result: 'LINK_REQUIRED',
        linkToken: 'mock-link',
        email: db.member.email,
      })
    }
    return HttpResponse.json({ result: 'LOGGED_IN', ...signIn() })
  }),
  http.post('/api/auth/google/link', () => HttpResponse.json(signIn())),

  http.get(
    '/api/members/me',
    ({ request }) => requireAuth(request) ?? HttpResponse.json(db.member),
  ),
  http.patch('/api/members/me', async ({ request }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const { nickname } = (await request.json()) as { nickname: string }
    db.member = { ...db.member, nickname }
    return HttpResponse.json(db.member)
  }),
  http.post('/api/members/me/google', ({ request }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    db.member = { ...db.member, google: { linked: true, email: 'minji@gmail.com' } }
    return HttpResponse.json({ google: db.member.google })
  }),
  http.delete('/api/members/me/google', ({ request }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    if (!db.member.hasPassword) {
      return fail(
        409,
        'PASSWORD_REQUIRED_FOR_UNLINK',
        '비밀번호를 먼저 설정해야 구글 연결을 해제할 수 있습니다.',
      )
    }
    db.member = { ...db.member, google: { linked: false, email: null } }
    return new HttpResponse(null, { status: 204 })
  }),
  http.patch('/api/members/me/password', async ({ request }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const body = (await request.json()) as PasswordChangeRequest
    if (body.currentPassword !== db.password) {
      return fail(401, 'INVALID_CURRENT_PASSWORD', '현재 비밀번호가 올바르지 않습니다.')
    }
    db.password = body.newPassword
    return HttpResponse.json({ accessToken: MOCK_ACCESS_TOKEN })
  }),
  http.post('/api/members/me/password', ({ request }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    db.member = { ...db.member, hasPassword: true }
    return new HttpResponse(null, { status: 204 })
  }),
  http.get(
    '/api/members/me/withdraw-summary',
    ({ request }) =>
      requireAuth(request) ??
      HttpResponse.json({
        tripCount: db.trips.length,
        planCount: db.plans.length,
        wishCount: db.likedIds.size,
        calendarEventCount: 12,
      }),
  ),
  http.delete('/api/members/me', async ({ request }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const body = (await request.json().catch(() => ({}))) as { password?: string }
    if (body.password !== db.password) {
      return fail(401, 'IDENTITY_VERIFICATION_FAILED', '본인 확인에 실패했습니다.')
    }
    db.loggedIn = false
    return new HttpResponse(null, { status: 204 })
  }),
]
