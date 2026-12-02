import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import {
  GoogleButton,
  PasswordField,
  authApi,
  isValidEmail,
  isValidPassword,
  useSignupStore,
} from '@/features/auth'
import { AppError } from '@/shared/api'
import { Button, StepHeading, TextField } from '@/shared/ui'

/** 회원가입 1단계 — 이메일·비밀번호 (시안 A-1) · FUNC-001-07 · AUTH_EMAIL_SEND */
export function SignupAccountStep({
  header,
  onNext,
}: {
  header: ReactNode
  onNext: (sent: { expiresIn: number; resendAfter: number }) => void
}) {
  const saved = useSignupStore()
  const [email, setEmail] = useState(saved.email ?? '')
  const [password, setPassword] = useState(saved.password ?? '')
  const [confirm, setConfirm] = useState('')
  const [takenEmail, setTakenEmail] = useState<string>()
  const [error, setError] = useState<string>()
  const [pending, setPending] = useState(false)

  const taken = takenEmail !== undefined && takenEmail === email.trim()
  const emailError = taken ? (
    <>
      이미 가입된 이메일이에요.{' '}
      <Link to="/login" className="font-semibold text-sky-text">
        로그인
      </Link>{' '}
      또는{' '}
      <Link to="/password/reset" className="font-semibold text-sky-text">
        비밀번호 찾기
      </Link>
    </>
  ) : email && !isValidEmail(email) ? (
    '이메일 형식이 아니에요'
  ) : undefined
  const confirmError = confirm && confirm !== password ? '비밀번호가 같지 않아요' : undefined
  const canSubmit =
    isValidEmail(email) && !taken && isValidPassword(password) && confirm === password && !pending

  // 인증 메일을 보내고, 이메일·비밀번호는 다음 단계까지 메모리에만 둔다
  const submit = async () => {
    setPending(true)
    setError(undefined)
    try {
      const sent = await authApi.sendEmailCode({ email: email.trim(), purpose: 'SIGNUP' })
      saved.set({ email: email.trim(), password, verificationToken: undefined })
      onNext(sent)
    } catch (e) {
      if (e instanceof AppError && e.is('EMAIL_ALREADY_EXISTS')) setTakenEmail(email.trim())
      else setError(e instanceof AppError ? e.message : '잠시 후 다시 시도해주세요.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex h-full min-h-[720px] flex-col">
      {header}
      <main className="flex flex-1 justify-center overflow-y-auto pt-[72px] pb-16">
        <form
          className="flex w-[440px] flex-col gap-[22px]"
          onSubmit={(e) => {
            e.preventDefault()
            if (canSubmit) void submit()
          }}
        >
          <StepHeading
            current={1}
            total={4}
            title="계정을 만들어요"
            description="로그인할 때 쓸 이메일과 비밀번호를 정해 주세요."
          />
          <TextField
            label="이메일"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={emailError}
          />
          <PasswordField label="비밀번호" value={password} onChange={setPassword} showRules />
          <PasswordField
            label="비밀번호 확인"
            value={confirm}
            onChange={setConfirm}
            matchWith={password}
            placeholder="한 번 더 입력"
            error={confirmError}
          />
          {error && (
            <p role="alert" className="-mt-2 text-[13px] font-semibold text-error">
              {error}
            </p>
          )}
          <Button type="submit" size="xl" disabled={!canSubmit}>
            인증 메일 받기
          </Button>
          <div className="flex items-center gap-3 text-[13px] text-muted">
            <span className="h-px flex-1 bg-line" />
            또는
            <span className="h-px flex-1 bg-line" />
          </div>
          <GoogleButton label="Google로 가입하기" />
        </form>
      </main>
    </div>
  )
}
