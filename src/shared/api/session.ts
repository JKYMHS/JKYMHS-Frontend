import { create } from 'zustand'

/**
 * 세션 (TRD 4.1). 액세스 토큰은 메모리에만 둔다. 리프레시 토큰은 httpOnly 쿠키라 FE가 모른다.
 * status: unknown(앱 시작 직후 재발급 확인 전) → authed / guest
 */
type SessionState = {
  accessToken?: string
  status: 'unknown' | 'authed' | 'guest'
  signIn: (accessToken: string) => void
  signOut: () => void
}

export const useSessionStore = create<SessionState>()((set) => ({
  accessToken: undefined,
  status: 'unknown',
  signIn: (accessToken) => set({ accessToken, status: 'authed' }),
  signOut: () => set({ accessToken: undefined, status: 'guest' }),
}))

export const getAccessToken = () => useSessionStore.getState().accessToken
