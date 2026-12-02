import { useSearchParams } from 'react-router'
import { useSessionStore } from '@/shared/api'
import { env } from '@/shared/config/env'

/**
 * 로그인 상태 (TRD 4장). 세션 스토어의 액세스 토큰으로 판단한다.
 * 목업 모드에서는 화면 확인용으로 주소에 `?guest=1`을 붙이면 비로그인으로 본다.
 */
export function useSession() {
  const [params] = useSearchParams()
  const authed = useSessionStore((s) => s.status === 'authed')
  const forcedGuest = env.apiMocking && params.get('guest') === '1'
  return { isLoggedIn: authed && !forcedGuest }
}
