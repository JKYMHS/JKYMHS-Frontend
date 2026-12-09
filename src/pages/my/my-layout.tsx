import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router'
import { WithdrawModal, memberApi, memberKeys, useLogout, useMe } from '@/features/auth'
import { AppError, useSessionStore } from '@/shared/api'
import { cn } from '@/shared/lib/cn'
import { ConfirmDialog, ProfileAvatar } from '@/shared/ui'

const MENU = [
  { to: '/my/likes', label: '찜한 곳' },
  { to: '/my/account', label: '계정' },
  { to: '/my/preferences', label: '취향 설정' },
  { to: '/my/calendar', label: '캘린더 연동' },
  { to: '/my/password', label: '비밀번호 변경' },
]

/**
 * 마이페이지 사이드 메뉴 (디자인 13, 시안 C-4·C-5) · FUNC-001-04, 10~12, 14, 15, 002-06, 005-01
 * MEMBER_ME_QUERY, AUTH_LOGOUT, MEMBER_WITHDRAW_SUMMARY, MEMBER_WITHDRAW
 */
export default function MyLayout() {
  const navigate = useNavigate()
  const client = useQueryClient()
  const me = useMe().data
  const logout = useLogout()
  const [logoutOpen, setLogoutOpen] = useState(false)
  const [withdrawOpen, setWithdrawOpen] = useState(false)
  const summary = useQuery({
    queryKey: memberKeys.withdrawSummary,
    queryFn: memberApi.withdrawSummary,
    enabled: withdrawOpen,
  }).data
  const withdraw = useMutation({
    mutationFn: (password: string) => memberApi.withdraw({ password }),
    // 탈퇴는 로그인으로 보내지 않고 검색 시작으로 간다
    onSuccess: () => {
      useSessionStore.getState().signOut({ leaving: true })
      client.clear()
      navigate('/', { replace: true })
    },
  })

  return (
    <div className="relative flex min-h-0 flex-1">
      <aside className="flex w-[300px] shrink-0 flex-col gap-1 border-r border-line px-5 py-7">
        <div className="flex items-center gap-3 px-3 pb-5">
          <ProfileAvatar name={me?.nickname} seed={me?.id} size="md" />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="truncate text-base font-bold">{me?.nickname}</span>
            <span className="truncate text-xs text-sub">{me?.email}</span>
          </span>
        </div>
        <nav aria-label="마이페이지" className="flex flex-col gap-1">
          {MENU.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'rounded-[10px] px-3.5 py-3 text-[15px]',
                  isActive
                    ? 'bg-sky-soft font-bold text-sky-text'
                    : 'font-medium hover:bg-[#F5F8FA]',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <button
          type="button"
          onClick={() => setLogoutOpen(true)}
          className="mt-auto px-3.5 py-3 text-left text-sm font-semibold text-sub"
        >
          로그아웃
        </button>
        <button
          type="button"
          onClick={() => setWithdrawOpen(true)}
          className="px-3.5 pb-3 text-left text-[13px] text-error"
        >
          회원 탈퇴
        </button>
      </aside>
      <Outlet />
      <ConfirmDialog
        open={logoutOpen}
        onOpenChange={setLogoutOpen}
        title="로그아웃할까요?"
        description="이 기기에서만 로그아웃돼요. 다른 기기는 그대로예요."
        confirmLabel="로그아웃"
        onConfirm={() => logout.mutate(undefined, { onSettled: () => navigate('/login') })}
      />
      {withdrawOpen && (
        <WithdrawModal
          open
          onOpenChange={setWithdrawOpen}
          summary={
            summary
              ? [
                  {
                    label: '여행·일정안',
                    value: `${summary.tripCount}개 여행 · ${summary.planCount}개 일정안`,
                    mono: true,
                  },
                  { label: '찜', value: `${summary.wishCount}곳`, mono: true },
                  { label: '취향·행동 데이터', value: '모두 삭제' },
                  {
                    label: '구글 캘린더 일정',
                    value: `올린 일정 ${summary.calendarEventCount}개 삭제`,
                  },
                ]
              : []
          }
          passwordless={me ? !me.hasPassword : false}
          pending={withdraw.isPending}
          error={withdraw.error instanceof AppError ? withdraw.error.message : undefined}
          onWithdraw={(password) => withdraw.mutate(password)}
        />
      )}
    </div>
  )
}
