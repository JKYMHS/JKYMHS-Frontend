import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router'
import {
  CodeInput,
  PasswordField,
  authApi,
  isValidEmail,
  isValidPassword,
  remainingAttempts,
} from '@/features/auth'
import { AppError } from '@/shared/api'
import { formatClock } from '@/shared/lib/time'
import { useCountdown } from '@/shared/lib/use-countdown'
import { Button, NamedStepHeader, TextField } from '@/shared/ui'

const STEPS = ['이메일 인증', '새 비밀번호']

type Verified = { email: string; verificationToken: string }

/** 비밀번호 찾기 2단계 (시안 A-2, A-3) · FUNC-001-09, 001-06 · AUTH_EMAIL_*, AUTH_PASSWORD_RESET */
export default function PasswordResetPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const step = params.get('step') === '2' ? 2 : 1
  // 인증 결과는 화면 이동 state로만 넘긴다(저장소에 두지 않음). 없으면 인증부터 다시 한다
  const verified = useLocation().state as Verified | null
  if (step === 2 && !verified?.verificationToken) return <Navigate to="/password/reset" replace />

  return (
    <div className="flex h-full min-h-[720px] flex-col">
      <NamedStepHeader
        steps={STEPS}
        current={step}
        action={
          <Link
            to="/login"
            className="text-sm font-semibold whitespace-nowrap text-sub hover:text-ink"
          >
            로그인으로 돌아가기
          </Link>
        }
      />
      <main className="flex flex-1 justify-center overflow-y-auto pt-24 pb-16">
        {step === 1 ? (
          <VerifyStep onNext={(v) => navigate('/password/reset?step=2', { state: v })} />
        ) : (
          <NewPasswordStep verified={verified!} />
        )}
      </main>
    </div>
  )
}

function VerifyStep({ onNext }: { onNext: (verified: Verified) => void }) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const ttl = useCountdown(0)
  const cooldown = useCountdown(0)
  const [sentTo, setSentTo] = useState<string>()
  const [resent, setResent] = useState(false)
  const [error, setError] = useState<string>()
  const [mismatch, setMismatch] = useState(false)
  const expired = sentTo !== undefined && ttl.left === 0

  // 가입 여부와 상관없이 같은 안내를 한다 (PRD 7 보안)
  const send = async () => {
    try {
      const res = await authApi.sendEmailCode({ email: email.trim(), purpose: 'RESET_PASSWORD' })
      ttl.restart(res.expiresIn)
      cooldown.restart(res.resendAfter)
      setResent(sentTo !== undefined)
      setSentTo(email.trim())
      setCode('')
      setError(undefined)
      setMismatch(false)
    } catch (e) {
      setError(e instanceof AppError ? e.message : '잠시 후 다시 시도해주세요.')
    }
  }
  const verify = async () => {
    try {
      const res = await authApi.verifyEmailCode({
        email: sentTo!,
        purpose: 'RESET_PASSWORD',
        code,
      })
      onNext({ email: sentTo!, verificationToken: res.verificationToken })
    } catch (e) {
      if (!(e instanceof AppError)) return setError('잠시 후 다시 시도해주세요.')
      if (e.is('VERIFICATION_CODE_EXPIRED')) ttl.restart(0)
      const left = remainingAttempts(e.description)
      setMismatch(e.is('VERIFICATION_CODE_MISMATCH'))
      setError(
        e.is('VERIFICATION_CODE_MISMATCH') && left !== undefined
          ? `코드가 맞지 않아요. ${left}번 더 입력할 수 있어요.`
          : e.message,
      )
    }
  }

  return (
    <form
      className="flex w-[440px] flex-col gap-[22px]"
      onSubmit={(e) => {
        e.preventDefault()
        if (code.length === 6 && sentTo && !expired) void verify()
      }}
    >
      <div className="flex flex-col gap-2">
        <h1 className="text-[34px] font-bold tracking-[-0.02em]">비밀번호를 잊으셨나요?</h1>
        <p className="text-base text-sub">가입한 이메일로 6자리 코드를 보내 드려요.</p>
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex items-end gap-2">
          <TextField
            label="이메일"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="flex-1"
          />
          <Button
            variant="secondary"
            disabled={cooldown.left > 0 || !isValidEmail(email)}
            onClick={() => void send()}
            className="h-12 shadow-[inset_0_0_0_1px_var(--color-line)]"
          >
            {sentTo ? '다시 받기' : '코드 받기'}
            {cooldown.left > 0 && (
              <span className="font-mono text-[13px]"> ({cooldown.left}초)</span>
            )}
          </Button>
        </div>
        {sentTo && (
          <p className="text-[13px] text-sub">
            {resent ? '새 코드를 보냈어요.' : '코드를 보냈어요.'} 메일이 안 왔다면 스팸함을 확인해
            주세요.
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold">인증 코드</span>
          {expired ? (
            <span role="alert" className="text-[13px] font-semibold text-error">
              코드가 만료됐어요. 다시 받아 주세요
            </span>
          ) : (
            sentTo && (
              <span className="text-[13px] text-sub">
                남은 시간 <b className="font-mono text-ink">{formatClock(ttl.left)}</b>
              </span>
            )
          )}
        </div>
        <CodeInput value={code} onChange={setCode} error={mismatch} />
        {error && !expired && <p className="text-[13px] text-error">{error}</p>}
      </div>
      <Button type="submit" size="xl" disabled={!sentTo || code.length < 6 || expired}>
        확인
      </Button>
    </form>
  )
}

function NewPasswordStep({ verified }: { verified: Verified }) {
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string>()
  const ok = isValidPassword(password) && password === confirm

  // 바꾸면 모든 기기 세션이 끝나고 잠금도 풀린다 (PRD 001-09)
  const reset = async () => {
    try {
      await authApi.resetPassword({ ...verified, newPassword: password })
      navigate('/login?reset=done', { replace: true })
    } catch (e) {
      setError(e instanceof AppError ? e.message : '잠시 후 다시 시도해주세요.')
    }
  }

  return (
    <form
      className="flex w-[440px] flex-col gap-[22px]"
      onSubmit={(e) => {
        e.preventDefault()
        if (ok) void reset()
      }}
    >
      <div className="flex flex-col gap-2">
        <h1 className="text-[34px] font-bold tracking-[-0.02em]">새 비밀번호를 정해 주세요</h1>
        <p className="text-base text-sub">
          <b className="text-ink">{verified.email}</b> 계정이에요.
        </p>
      </div>
      <PasswordField label="새 비밀번호" value={password} onChange={setPassword} showRules />
      <PasswordField
        label="새 비밀번호 확인"
        value={confirm}
        onChange={setConfirm}
        matchWith={password}
        placeholder="한 번 더 입력"
        error={confirm && confirm !== password ? '비밀번호가 같지 않아요' : undefined}
      />
      <p className="rounded-xl bg-[#F8FAFB] px-4 py-3.5 text-[13px] leading-normal text-sub">
        바꾸면 로그인된 모든 기기에서 로그아웃되고, 로그인 잠금도 풀려요.
      </p>
      {error && (
        <p role="alert" className="text-[13px] font-semibold text-error">
          {error}
        </p>
      )}
      <Button type="submit" size="xl" disabled={!ok}>
        비밀번호 바꾸기
      </Button>
    </form>
  )
}
