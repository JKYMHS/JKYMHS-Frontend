import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import {
  authApi,
  consumeOAuthState,
  memberApi,
  memberKeys,
  redirectUriOf,
  safeReturnTo,
  useSignupStore,
} from '@/features/auth'
import { calendarApi, calendarKeys } from '@/features/calendar'
import { AppError, useSessionStore } from '@/shared/api'

/**
 * 구글 콜백 (TRD 4.4) · FUNC-001-02, 04, 08, 005-01 · AUTH_GOOGLE_LOGIN, MEMBER_GOOGLE_LINK, CALENDAR_CONNECT
 * 1. state가 보낸 것과 다르면 버리고 로그인으로 보낸다
 * 2. 동의를 취소했으면(error=access_denied) 원래 화면으로 돌아간다
 * 3. 목적에 따라 code를 서버에 넘긴다
 */
export default function GoogleCallbackPage() {
  const navigate = useNavigate()
  const client = useQueryClient()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const [message, setMessage] = useState<string>()
  const ran = useRef(false)

  useEffect(() => {
    if (ran.current) return // StrictMode에서 code를 두 번 보내지 않게
    ran.current = true
    const saved = consumeOAuthState(params.get('state'))
    const code = params.get('code')
    if (!saved) {
      navigate('/login', { replace: true })
      return
    }
    const back = safeReturnTo(saved.returnTo)
    if (params.get('error') || !code) {
      const cancelled = {
        login: back,
        link: '/my/account',
        withdraw: '/my/account',
        calendar: '/my/calendar',
      }
      navigate(cancelled[saved.purpose], { replace: true })
      return
    }
    const redirectUri = redirectUriOf(saved.purpose)
    const fail = (e: unknown) =>
      setMessage(e instanceof AppError ? e.message : '구글 인증에 실패했습니다. 다시 시도해주세요.')

    if (saved.purpose === 'calendar' || pathname.includes('/calendar/')) {
      calendarApi
        .connect(code, redirectUri)
        .then(() => client.invalidateQueries({ queryKey: calendarKeys.all }))
        .then(() => navigate('/my/calendar?linked=1', { replace: true }))
        .catch(fail)
      return
    }
    if (saved.purpose === 'withdraw') {
      // 구글로만 가입한 계정의 탈퇴 본인 확인 (MEMBER_WITHDRAW)
      memberApi
        .withdraw({ googleCode: code, redirectUri })
        .then(() => {
          useSessionStore.getState().signOut()
          client.clear()
          navigate('/', { replace: true })
        })
        .catch(fail)
      return
    }
    if (saved.purpose === 'link') {
      memberApi
        .linkGoogle({ code, redirectUri })
        .then(() => client.invalidateQueries({ queryKey: memberKeys.me }))
        .then(() => navigate('/my/account', { replace: true }))
        .catch(fail)
      return
    }
    authApi
      .googleLogin({ code, redirectUri })
      .then((res) => {
        if (res.result === 'LINK_REQUIRED') {
          navigate('/link-account', {
            replace: true,
            state: { linkToken: res.linkToken, email: res.email, returnTo: back },
          })
          return
        }
        useSessionStore.getState().signIn(res.accessToken)
        if (res.result === 'SIGNED_UP') {
          // 처음 들어온 구글 계정은 약관 동의부터 (PRD 001-08)
          useSignupStore.getState().set({ google: true })
          navigate('/signup?step=3', { replace: true })
        } else if (res.onboardingStatus === 'NOT_STARTED') {
          navigate(`/onboarding?returnTo=${encodeURIComponent(back)}`, { replace: true })
        } else navigate(back, { replace: true })
      })
      .catch(fail)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
      {message ? (
        <>
          <p role="alert" className="text-[15px] font-semibold text-error">
            {message}
          </p>
          <Link to="/login" className="text-sm font-semibold text-sky-text">
            로그인으로 돌아가기
          </Link>
        </>
      ) : (
        <p role="status" className="text-sm text-sub">
          구글 계정을 확인하고 있어요
        </p>
      )}
    </div>
  )
}
