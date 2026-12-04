import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { memberApi, memberKeys, startGoogleAuth, useMe } from '@/features/auth'
import { consentApi, type ConsentType } from '@/features/consent'
import { AppError } from '@/shared/api'
import { Button, ConfirmDialog, SettingsRow, TextField, Toast, Toggle } from '@/shared/ui'
import { MySection } from './my-section'

/** 이름 1~30자 (서버 NicknameUpdateRequest) */
const NAME_MAX = 30

const CONSENTS: { type: ConsentType; title: string; text: string }[] = [
  { type: 'LOCATION', title: '위치 정보 이용', text: '현재 위치를 출발지로 쓸 때' },
  {
    type: 'BEHAVIOR_DATA',
    title: '행동 데이터 수집·이용',
    text: '찜·조회·여행 기록으로 추천을 맞춰요',
  },
  { type: 'EMAIL_NOTIFICATION', title: '이메일 알림 수신', text: '다녀온 여행의 방문 확인 메일' },
]

/**
 * 마이페이지 — 계정 (시안 C-1) · FUNC-001-04 구글 연결, 001-15 동의 설정
 * MEMBER_ME_QUERY, MEMBER_NICKNAME_UPDATE, MEMBER_GOOGLE_LINK·UNLINK, MEMBER_CONSENT_*
 */
export default function AccountPage() {
  const client = useQueryClient()
  const me = useMe().data
  const consents = useQuery({ queryKey: ['consents'], queryFn: consentApi.list }).data?.consents
  const agreed = (type: ConsentType) => consents?.find((c) => c.type === type)?.agreed ?? false
  const [confirmBehaviorOff, setConfirmBehaviorOff] = useState(false)
  const [draftName, setDraftName] = useState<string>()
  const [error, setError] = useState<string>()
  const onError = (e: unknown) =>
    setError(e instanceof AppError ? e.message : '잠시 후 다시 시도해주세요.')

  const updateConsent = useMutation({
    mutationFn: ({ type, on }: { type: ConsentType; on: boolean }) =>
      consentApi.update({ consents: [{ type, agreed: on }] }),
    // 응답에는 바뀐 항목만 있어서 전체를 다시 받는다
    onSuccess: () => client.invalidateQueries({ queryKey: ['consents'] }),
    onError,
  })
  const rename = useMutation({
    mutationFn: memberApi.changeNickname,
    onSuccess: (res) => {
      client.setQueryData(memberKeys.me, res)
      setDraftName(undefined)
    },
    onError,
  })
  // 비밀번호가 없으면 서버가 막는다 (PASSWORD_REQUIRED_FOR_UNLINK)
  const unlink = useMutation({
    mutationFn: memberApi.unlinkGoogle,
    onSuccess: () => client.invalidateQueries({ queryKey: memberKeys.me }),
    onError,
  })

  const change = (type: ConsentType, on: boolean) => {
    // 행동 데이터를 끄면 기존 데이터가 지워지므로 먼저 묻는다 (001-15)
    if (type === 'BEHAVIOR_DATA' && !on) return setConfirmBehaviorOff(true)
    updateConsent.mutate({ type, on })
  }
  const googleLinked = me?.google.linked ?? false

  return (
    <MySection title="계정" description="로그인 정보와 정보 이용 동의를 관리해요.">
      <ConfirmDialog
        open={draftName !== undefined}
        onOpenChange={() => setDraftName(undefined)}
        className="w-[420px]"
        title="이름 바꾸기"
        description="화면 위 프로필과 공유한 여행에 보이는 이름이에요."
        confirmLabel="바꾸기"
        onConfirm={() => {
          const next = draftName?.trim()
          if (next) rename.mutate(next)
        }}
      >
        <TextField
          aria-label="이름"
          value={draftName ?? ''}
          maxLength={NAME_MAX}
          onChange={(e) => setDraftName(e.target.value)}
          error={draftName?.trim() ? undefined : '이름을 입력해 주세요'}
          suffix={
            <span className="font-mono text-xs text-muted">
              {draftName?.length ?? 0}/{NAME_MAX}
            </span>
          }
        />
      </ConfirmDialog>
      <SettingsRow title="이메일" hint="로그인 아이디">
        <span className="text-[15px]">{me?.email}</span>
      </SettingsRow>
      <SettingsRow
        title="이름"
        hint="화면에 보이는 이름"
        aside={
          <Button variant="secondary" size="xs" onClick={() => setDraftName(me?.nickname ?? '')}>
            바꾸기
          </Button>
        }
      >
        <span className="text-[15px]">{me?.nickname}</span>
      </SettingsRow>
      <SettingsRow
        title="구글 계정"
        hint="구글로도 로그인"
        aside={
          googleLinked ? (
            <Button variant="secondary" size="xs" onClick={() => unlink.mutate()}>
              연결 해제
            </Button>
          ) : (
            <Button variant="soft" size="xs" onClick={() => startGoogleAuth('link')}>
              구글 계정 연결
            </Button>
          )
        }
      >
        {googleLinked ? (
          <span className="flex items-center gap-3">
            <span className="grid size-7 place-items-center rounded-full bg-field text-[13px] font-bold text-[#4285F4]">
              G
            </span>
            <span className="text-sm">{me?.google.email}</span>
            <span className="rounded-md bg-done-soft px-[9px] py-[3px] text-xs font-semibold text-done">
              ● 연결됨
            </span>
          </span>
        ) : (
          <span className="text-sm text-sub">연결된 구글 계정이 없어요</span>
        )}
      </SettingsRow>

      <h2 className="mt-7 pb-1.5 text-[15px] font-bold">정보 이용 동의</h2>
      <div className="border-b border-surface">
        {CONSENTS.map((c) => (
          <SettingsRow
            key={c.type}
            title={c.title}
            hint="선택"
            aside={
              <Toggle
                checked={agreed(c.type)}
                onCheckedChange={(on) => change(c.type, on)}
                label={c.title}
              />
            }
          >
            <span className="text-sm text-[#3E4640]">{c.text}</span>
          </SettingsRow>
        ))}
      </div>
      <p className="mt-3.5 text-[13px] text-sub">
        필수 동의(만 14세 이상, 이용약관, 개인정보 수집·이용)는 철회할 수 없어요. 원하지 않으면{' '}
        <b className="font-semibold text-error">회원 탈퇴</b>를 해 주세요.
      </p>

      <ConfirmDialog
        open={confirmBehaviorOff}
        onOpenChange={setConfirmBehaviorOff}
        className="w-[460px]"
        title="행동 데이터 수집을 끌까요?"
        description={
          <>
            지금까지 모은 찜·조회·여행 기록 기반 데이터가 <b className="text-ink">삭제</b>되고,
            추천이 덜 정확해질 수 있어요.
          </>
        }
        cancelLabel="그대로 두기"
        confirmLabel="끄고 삭제하기"
        onConfirm={() => {
          updateConsent.mutate({ type: 'BEHAVIOR_DATA', on: false })
          setConfirmBehaviorOff(false)
        }}
      />
      {error && <Toast onClose={() => setError(undefined)}>{error}</Toast>}
    </MySection>
  )
}
