import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSessionStore } from '@/shared/api'
import { authApi, memberApi } from './requests'

export const memberKeys = {
  me: ['member', 'me'] as const,
  withdrawSummary: ['member', 'withdraw-summary'] as const,
}

/** 내 정보 (MEMBER_ME_QUERY). 로그인했을 때만 부른다 */
export function useMe() {
  const authed = useSessionStore((s) => s.status === 'authed')
  return useQuery({ queryKey: memberKeys.me, queryFn: memberApi.me, enabled: authed })
}

/** 로그아웃 (AUTH_LOGOUT): 서버가 리프레시 쿠키를 지우고, FE는 세션과 캐시를 비운다 */
export function useLogout() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => authApi.logout().catch(() => undefined),
    onSettled: () => {
      useSessionStore.getState().signOut()
      client.clear()
    },
  })
}
