import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { PasswordField, isValidPassword, memberApi, memberKeys, useMe } from '@/features/auth'
import { AppError, useSessionStore } from '@/shared/api'
import { Button, Toast } from '@/shared/ui'
import { MySection } from './my-section'

/**
 * 마이페이지 — 비밀번호 변경 (시안 C-3) · FUNC-001-10 · MEMBER_PASSWORD_CHANGE, MEMBER_PASSWORD_SET
 * 구글로만 가입한 계정(비밀번호 없음)은 "비밀번호 설정"
 */
export default function PasswordPage() {
  const client = useQueryClient()
  const me = useMe().data
  const settingNew = me ? !me.hasPassword : false
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [wrongCurrent, setWrongCurrent] = useState<string>()
  const [notice, setNotice] = useState<string>()
  const [pending, setPending] = useState(false)
  const ok = (settingNew || current) && isValidPassword(next) && next === confirm && !pending

  const submit = async () => {
    setPending(true)
    try {
      if (settingNew) {
        await memberApi.setPassword(next)
        await client.invalidateQueries({ queryKey: memberKeys.me })
        setNotice('비밀번호를 정했어요. 이제 이메일로도 로그인할 수 있어요')
      } else {
        // 다른 기기는 로그아웃되고, 이 기기는 새 토큰으로 이어서 쓴다
        const res = await memberApi.changePassword({ currentPassword: current, newPassword: next })
        useSessionStore.getState().signIn(res.accessToken)
        setNotice('비밀번호를 바꿨어요. 다른 기기에서는 로그아웃됐어요')
      }
      setCurrent('')
      setNext('')
      setConfirm('')
    } catch (e) {
      if (e instanceof AppError && e.is('INVALID_CURRENT_PASSWORD')) setWrongCurrent(e.message)
      else setNotice(e instanceof AppError ? e.message : '잠시 후 다시 시도해주세요.')
    } finally {
      setPending(false)
    }
  }

  return (
    <MySection
      title={settingNew ? '비밀번호 설정' : '비밀번호 변경'}
      description={
        settingNew
          ? '구글로만 가입한 계정이에요. 비밀번호를 정하면 이메일로도 로그인할 수 있어요.'
          : '바꾸면 이 기기를 뺀 다른 기기에서는 로그아웃돼요.'
      }
    >
      <form
        className="flex w-[440px] flex-col gap-5 pt-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (ok) void submit()
        }}
      >
        {!settingNew && (
          <PasswordField
            label="현재 비밀번호"
            value={current}
            onChange={(v) => {
              setCurrent(v)
              setWrongCurrent(undefined)
            }}
            autoComplete="current-password"
            error={wrongCurrent}
          />
        )}
        <PasswordField label="새 비밀번호" value={next} onChange={setNext} showRules />
        <PasswordField
          label="새 비밀번호 확인"
          value={confirm}
          onChange={setConfirm}
          matchWith={next}
          placeholder="한 번 더 입력"
          error={confirm && confirm !== next ? '비밀번호가 같지 않아요' : undefined}
        />
        <div>
          <Button type="submit" disabled={!ok} className="px-[22px]">
            {settingNew ? '비밀번호 정하기' : '비밀번호 바꾸기'}
          </Button>
        </div>
      </form>
      {notice && <Toast onClose={() => setNotice(undefined)}>{notice}</Toast>}
    </MySection>
  )
}
