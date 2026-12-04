import { useEffect } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { useSessionStore } from '@/shared/api'
import { loginPath } from '../model/return-to'

/**
 * 로그인 필요 화면 (PRD 5.0, TRD 3장). 비로그인이면 지금 주소를 복귀 주소로 넘겨 로그인으로 보낸다.
 * 세션이 끝나 재발급이 실패해도(401) 세션 스토어가 guest가 되어 여기서 로그인으로 보낸다
 */
export function RequireAuth() {
  const status = useSessionStore((s) => s.status)
  const leaving = useSessionStore((s) => s.leaving)
  const { pathname, search } = useLocation()
  // 옮겨 간 뒤에는 보통 비로그인이다. 그대로 두면 다음에 들어올 때 빈 화면이 된다
  useEffect(() => () => useSessionStore.setState({ leaving: false }), [])
  if (status === 'guest' && leaving) return null
  if (status === 'guest') return <Navigate to={loginPath(pathname + search)} replace />
  return <Outlet />
}
