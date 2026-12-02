import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { GoogleButton, authApi, safeReturnTo } from '@/features/auth'
import { AppError, useSessionStore } from '@/shared/api'
import { MapCanvas, NumberMarker, RouteLine } from '@/shared/map'
import { Button, Logo, TextField, Toast } from '@/shared/ui'

const COURSE = [
  { x: 27.6, y: 54.2 },
  { x: 43.4, y: 41.7 },
  { x: 61.8, y: 33.3 },
  { x: 71, y: 49 },
]

/** 로그인 (디자인 01) · FUNC-001-01, 02, 03 · AUTH_LOGIN */
export default function LoginPage() {
  const navigate = useNavigate()
  const [showPassword, setShowPassword] = useState(false)
  const [params] = useSearchParams()
  const returnTo = safeReturnTo(params.get('returnTo'))
  // 비밀번호 찾기를 마치고 오면 완료 알림 (FUNC-001-09)
  const [resetDone, setResetDone] = useState(params.get('reset') === 'done')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<{ code: string; message: string }>()
  const [pending, setPending] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setPending(true)
    setError(undefined)
    try {
      const res = await authApi.login({ email: email.trim(), password })
      useSessionStore.getState().signIn(res.accessToken)
      // 온보딩을 마치지 않았으면 온보딩부터 (PRD 001-01)
      navigate(
        res.onboardingStatus === 'NOT_STARTED'
          ? `/onboarding?returnTo=${encodeURIComponent(returnTo)}`
          : returnTo,
        { replace: true },
      )
    } catch (err) {
      // 이메일·비밀번호 중 무엇이 틀렸는지 구분하지 않는 서버 문구를 그대로 쓴다
      setError(
        err instanceof AppError
          ? { code: err.code, message: err.message }
          : { code: 'UNKNOWN', message: '잠시 후 다시 시도해주세요.' },
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex h-full min-h-[720px]">
      <section className="relative flex-1 overflow-hidden" aria-hidden>
        <MapCanvas
          river="low"
          svg={
            <>
              <RouteLine mode="walk" color="#1E9DEB" points={[COURSE[0], COURSE[1]]} />
              <RouteLine mode="transit" color="#1E9DEB" points={[COURSE[1], COURSE[2]]} />
              <RouteLine mode="taxi" color="#1E9DEB" points={[COURSE[2], COURSE[3]]} />
            </>
          }
        >
          {COURSE.map((point, i) => (
            <NumberMarker key={i} point={point} n={i + 1} color="#1E9DEB" className="shadow-none" />
          ))}
        </MapCanvas>
        <Logo className="absolute top-14 left-14 text-[22px]" />
        <div className="absolute bottom-16 left-14 flex flex-col gap-2.5">
          <p className="text-[40px] leading-[1.2] font-bold tracking-[-0.025em]">
            취향대로 짠 여행 코스,
            <br />
            지도 위에서 바로.
          </p>
          <p className="text-base text-sub">축제를 찾고, 비교하고, AI에게 코스를 맡기세요.</p>
        </div>
      </section>
      <section className="flex w-[640px] shrink-0 items-center justify-center">
        <form className="flex w-[400px] flex-col gap-5" onSubmit={(e) => void submit(e)}>
          <div className="flex flex-col gap-1.5">
            <h1 className="text-[28px] font-bold tracking-[-0.015em]">로그인</h1>
            <p className="text-[15px] text-sub">저장한 일정과 찜을 이어서 볼 수 있어요</p>
          </div>
          <TextField
            label="이메일"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <TextField
            label="비밀번호"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            suffix={
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="text-[13px] font-semibold text-sub"
              >
                {showPassword ? '숨기기' : '보기'}
              </button>
            }
          />
          {error && (
            <p role="alert" className="-mt-2 text-[13px] font-semibold text-error">
              {error.message}
            </p>
          )}
          <Button type="submit" size="xl" disabled={!email || !password || pending}>
            로그인
          </Button>
          <div className="flex items-center gap-3 text-[13px] text-muted">
            <span className="h-px flex-1 bg-line" />
            또는
            <span className="h-px flex-1 bg-line" />
          </div>
          <GoogleButton
            returnTo={returnTo}
            className={error?.code === 'GOOGLE_ONLY_ACCOUNT' ? 'ring-2 ring-sky' : undefined}
          />
          <div className="flex justify-between text-sm font-semibold">
            <Link to="/password/reset" className="text-sub">
              비밀번호 찾기
            </Link>
            <Link to="/signup" className="text-sky-text">
              회원가입
            </Link>
          </div>
        </form>
      </section>
      {resetDone && (
        <Toast onClose={() => setResetDone(false)}>
          비밀번호를 바꿨어요. 새 비밀번호로 로그인해 주세요.
        </Toast>
      )}
    </div>
  )
}
