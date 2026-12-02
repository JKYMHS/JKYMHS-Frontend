import { useState, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import {
  CODE_TTL_SECONDS,
  RESEND_COOLDOWN_SECONDS,
  authApi,
  remainingAttempts,
  useSignupStore,
} from '@/features/auth'
import { consentApi, termBodies, terms, type TermItem } from '@/features/consent'
import { AppError, isReady, useSessionStore } from '@/shared/api'
import { cn } from '@/shared/lib/cn'
import { formatClock } from '@/shared/lib/time'
import { useCountdown } from '@/shared/lib/use-countdown'
import { SignupAccountStep } from './signup-account-step'
import {
  Button,
  Checkbox,
  Modal,
  NamedStepHeader,
  StepHeading,
  StepLayout,
  Toast,
} from '@/shared/ui'

const STEPS = ['이메일 · 비밀번호', '이메일 인증', '약관 동의', '취향 입력']

/** 회원가입 4단계 (시안 A-1, 디자인 02 이메일 인증, 02-2 약관 동의) · FUNC-001-05~08 */
export default function SignupPage() {
  const [params, setParams] = useSearchParams()
  const step = Math.min(Math.max(Number(params.get('step')) || 1, 1), 3)
  const goTo = (n: number) => setParams({ step: String(n) })
  const signup = useSignupStore()
  const [sent, setSent] = useState({
    expiresIn: CODE_TTL_SECONDS,
    resendAfter: RESEND_COOLDOWN_SECONDS,
  })

  // 단계 사이 값은 메모리에만 있어서, 새로고침했으면 앞 단계부터 다시 한다
  if (step === 2 && !signup.email) return <Navigate to="/signup?step=1" replace />
  if (step === 3 && !signup.verificationToken && !signup.google) {
    return <Navigate to="/signup?step=1" replace />
  }

  const header = (
    <NamedStepHeader
      steps={STEPS}
      current={step}
      action={
        <span className="text-sm whitespace-nowrap text-sub">
          이미 계정이 있나요?{' '}
          <Link to="/login" className="font-semibold text-sky-text">
            로그인
          </Link>
        </span>
      }
    />
  )

  if (step === 1) {
    return (
      <SignupAccountStep
        header={header}
        onNext={(res) => {
          setSent(res)
          goTo(2)
        }}
      />
    )
  }
  if (step === 2) {
    return (
      <EmailVerifyStep
        key={signup.email}
        header={header}
        email={signup.email!}
        sent={sent}
        onNext={() => goTo(3)}
        onChangeEmail={() => goTo(1)}
      />
    )
  }
  return <TermsStep header={header} onPrev={() => goTo(signup.google ? 1 : 2)} />
}

/** 2단계 이메일 인증 (FUNC-001-06 · AUTH_EMAIL_VERIFY) */
function EmailVerifyStep({
  header,
  email,
  sent: firstSent,
  onNext,
  onChangeEmail,
}: {
  header: ReactNode
  email: string
  sent: { expiresIn: number; resendAfter: number }
  onNext: () => void
  onChangeEmail: () => void
}) {
  const setSignup = useSignupStore((s) => s.set)
  const [code, setCode] = useState('')
  const ttl = useCountdown(firstSent.expiresIn)
  const cooldown = useCountdown(firstSent.resendAfter)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string>()
  const [mustResend, setMustResend] = useState(false)
  const expired = ttl.left === 0 || mustResend
  const complete = code.length === 6 && !expired

  const resend = async () => {
    try {
      const res = await authApi.sendEmailCode({ email, purpose: 'SIGNUP' })
      ttl.restart(res.expiresIn)
      cooldown.restart(res.resendAfter)
      setCode('')
      setSent(true)
      setError(undefined)
      setMustResend(false)
    } catch (e) {
      setError(e instanceof AppError ? e.message : '잠시 후 다시 시도해주세요.')
    }
  }
  const verify = async () => {
    try {
      const res = await authApi.verifyEmailCode({ email, purpose: 'SIGNUP', code })
      setSignup({ verificationToken: res.verificationToken })
      onNext()
    } catch (e) {
      if (!(e instanceof AppError)) return setError('잠시 후 다시 시도해주세요.')
      if (e.is('VERIFICATION_CODE_EXPIRED')) setMustResend(true)
      const left = remainingAttempts(e.description)
      setError(
        e.is('VERIFICATION_CODE_MISMATCH') && left !== undefined
          ? `코드가 맞지 않아요. ${left}번 더 입력할 수 있어요.`
          : e.message,
      )
    }
  }

  return (
    <StepLayout header={header} bodyClassName="gap-8 pt-24">
      <StepHeading
        current={2}
        total={4}
        align="center"
        title="메일로 받은 6자리 코드를 입력하세요"
        description={
          <>
            <strong className="font-semibold text-ink">{email}</strong>으로 보냈어요 ·{' '}
            <button
              type="button"
              onClick={onChangeEmail}
              className="font-semibold text-sky-text hover:underline"
            >
              이메일 바꾸기
            </button>
          </>
        }
      />
      <label className="relative grid grid-cols-6 gap-3.5">
        <span className="sr-only">인증 코드 6자리</span>
        <input
          autoFocus
          aria-label="인증 코드 6자리"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          className="peer absolute inset-0 opacity-0"
        />
        {Array.from({ length: 6 }, (_, i) => {
          const current = i === code.length
          return (
            <span
              key={i}
              aria-hidden
              className={cn(
                'grid h-[104px] place-items-center rounded-2xl border border-line font-mono text-[44px] font-bold',
                current &&
                  'peer-focus:border-[1.5px] peer-focus:border-sky peer-focus:shadow-[0_0_0_5px_var(--color-sky-soft)]',
              )}
            >
              {code[i] ?? (current && <span className="h-11 w-0.5 animate-pulse bg-sky" />)}
            </span>
          )
        })}
      </label>
      <div className="flex justify-between text-[15px]">
        {expired ? (
          <span role="alert" className="font-semibold text-error">
            코드가 만료됐어요. 새 코드를 받아 주세요
          </span>
        ) : (
          <span className="text-sub">
            남은 시간{' '}
            <span className="font-mono font-semibold text-ink">{formatClock(ttl.left)}</span>
          </span>
        )}
        <button
          type="button"
          disabled={cooldown.left > 0}
          onClick={() => void resend()}
          className="font-semibold text-sky-text hover:underline disabled:text-[#A3AAB0] disabled:no-underline"
        >
          코드 다시 받기
          {cooldown.left > 0 && <span className="font-mono"> ({cooldown.left}초)</span>}
        </button>
      </div>
      {error && !expired && (
        <p role="alert" className="-mt-4 text-center text-[13px] font-semibold text-error">
          {error}
        </p>
      )}
      <Button size="xl" className="h-14" disabled={!complete} onClick={() => void verify()}>
        확인
      </Button>
      <p className="text-center text-sm leading-normal text-sub">
        메일이 안 왔다면 스팸함을 확인해 주세요. 5회 틀리면 새 코드를 받아야 해요.
      </p>
      {sent && <Toast onClose={() => setSent(false)}>{email}으로 새 코드를 보냈어요</Toast>}
    </StepLayout>
  )
}

/**
 * 3단계 약관 동의 (FUNC-001-05 · AUTH_SIGNUP, MEMBER_CONSENT_UPDATE)
 * - 이메일 가입: 가입 요청에 동의를 담는다. 위치 정보는 가입 본문에 없어 가입 직후 따로 저장한다 (TRD 7장)
 * - 구글 가입(SIGNED_UP): 계정은 이미 있어 동의만 저장한다
 */
function TermsStep({ header, onPrev }: { header: ReactNode; onPrev: () => void }) {
  const navigate = useNavigate()
  const signup = useSignupStore()
  const [error, setError] = useState<string>()
  const [pending, setPending] = useState(false)
  const [agreed, setAgreed] = useState(terms.map((t) => t.id))
  const required = terms.filter((t) => t.required)
  const optional = terms.filter((t) => !t.required)
  const count = (list: typeof terms) => list.filter((t) => agreed.includes(t.id)).length
  const allAgreed = agreed.length === terms.length
  const requiredOk = count(required) === required.length
  const toggle = (id: string) =>
    setAgreed((list) => (list.includes(id) ? list.filter((v) => v !== id) : [...list, id]))
  const [viewing, setViewing] = useState<TermItem>()
  const agreedTo = (type: TermItem['type']) =>
    terms.some((t) => t.type === type && agreed.includes(t.id))

  const submit = async () => {
    setPending(true)
    setError(undefined)
    try {
      if (!signup.google) {
        const res = await authApi.signup({
          email: signup.email!,
          verificationToken: signup.verificationToken!,
          password: signup.password!,
          consents: {
            age14: agreedTo('AGE_14'),
            terms: agreedTo('TERMS'),
            privacy: agreedTo('PRIVACY'),
            behaviorData: agreedTo('BEHAVIOR_DATA'),
            emailNotification: agreedTo('EMAIL_NOTIFICATION'),
            ...(isReady('signupLocationConsent') ? { location: agreedTo('LOCATION') } : {}),
          },
        })
        useSessionStore.getState().signIn(res.accessToken)
      }
      const later = signup.google
        ? terms.map((t) => ({ type: t.type, agreed: agreedTo(t.type) }))
        : agreedTo('LOCATION') && !isReady('signupLocationConsent')
          ? [{ type: 'LOCATION' as const, agreed: true }]
          : []
      if (later.length) await consentApi.update({ consents: later })
      // 가입 값(비밀번호 포함)은 온보딩이 열리면 지운다. 여기서 지우면 이 화면이 1단계로 돌려보낸다
      navigate('/onboarding', { replace: true })
    } catch (e) {
      if (e instanceof AppError && e.is('EMAIL_NOT_VERIFIED')) {
        setError('이메일 인증이 만료됐어요. 다시 인증해 주세요')
        return onPrev()
      }
      setError(e instanceof AppError ? e.message : '잠시 후 다시 시도해주세요.')
    } finally {
      setPending(false)
    }
  }

  return (
    <StepLayout
      header={header}
      bodyClassName="gap-6"
      tray={
        <>
          <Button variant="secondary" onClick={onPrev} className="px-4">
            이전
          </Button>
          <span className="flex-1 text-[13px] text-sub">
            필수{' '}
            <span className="font-mono font-semibold text-ink">
              {count(required)}/{required.length}
            </span>{' '}
            · 선택{' '}
            <span className="font-mono font-semibold text-ink">
              {count(optional)}/{optional.length}
            </span>
          </span>
          <Button
            disabled={!requiredOk || pending}
            onClick={() => void submit()}
            className="px-[22px]"
          >
            동의하고 가입하기
          </Button>
        </>
      }
    >
      <StepHeading
        current={3}
        total={4}
        title="약관에 동의해 주세요"
        description="필수 항목에 동의해야 가입할 수 있어요. 선택 항목은 나중에 마이페이지에서 바꿀 수 있어요."
      />
      <label
        className={cn(
          'grid cursor-pointer grid-cols-[28px_minmax(0,1fr)] items-center gap-3.5 rounded-[14px] p-5',
          allAgreed
            ? 'bg-sky-soft shadow-[inset_0_0_0_1.5px_var(--color-sky)]'
            : 'shadow-[inset_0_0_0_1px_var(--color-line)]',
        )}
      >
        <Checkbox
          size="lg"
          checked={allAgreed}
          onCheckedChange={(on) => setAgreed(on ? terms.map((t) => t.id) : [])}
          label="전체 동의"
        />
        <span className="flex flex-col gap-[3px]">
          <span className="text-lg font-bold">전체 동의</span>
          <span className="text-[13px] text-sub">
            필수 {required.length}개와 선택 {optional.length}개에 모두 동의해요
          </span>
        </span>
      </label>
      <ul className="flex flex-col">
        {terms.map((t) => (
          <li
            key={t.id}
            className="grid grid-cols-[28px_52px_minmax(0,1fr)_auto] items-center gap-3 border-b border-surface px-5 py-3.5"
          >
            <Checkbox
              checked={agreed.includes(t.id)}
              onCheckedChange={() => toggle(t.id)}
              label={t.name}
            />
            <span
              className={cn(
                'justify-self-start rounded-md px-2 py-0.5 text-xs font-bold whitespace-nowrap',
                t.required ? 'bg-sky-soft text-sky-text' : 'bg-field text-sub',
              )}
            >
              {t.required ? '필수' : '선택'}
            </span>
            <span className="flex flex-col gap-0.5">
              <span className="text-[15px] font-semibold">{t.name}</span>
              {t.description && <span className="text-[13px] text-sub">{t.description}</span>}
            </span>
            <button
              type="button"
              aria-label={`${t.name} 보기`}
              onClick={() => setViewing(t)}
              className="text-[13px] font-semibold whitespace-nowrap text-sub hover:text-ink"
            >
              보기 ›
            </button>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="text-[13px] font-semibold text-error">
          {error}
        </p>
      )}
      <p className="text-[13px] leading-normal text-sub">
        만 14세 미만은 가입할 수 없어요. 위치 정보는 출발지·주변 장소 추천에만 쓰이고, 추천이 끝나면
        저장하지 않아요.
      </p>
      {viewing && (
        <Modal
          open
          onOpenChange={() => setViewing(undefined)}
          closeButton
          title={viewing.name}
          description={<span className="text-sm">{viewing.required ? '필수' : '선택'} 항목</span>}
          className="w-[560px] gap-4 rounded-[20px]"
        >
          <div className="max-h-[360px] overflow-y-auto rounded-xl bg-field px-5 py-4 text-sm leading-relaxed whitespace-pre-line text-sub">
            {termBodies[viewing.id]}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setViewing(undefined)}>
              닫기
            </Button>
            <Button
              onClick={() => {
                if (!agreed.includes(viewing.id)) toggle(viewing.id)
                setViewing(undefined)
              }}
            >
              동의
            </Button>
          </div>
        </Modal>
      )}
    </StepLayout>
  )
}
