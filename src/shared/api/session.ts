import { create } from 'zustand'

/**
 * 세션 (TRD 4.1). 액세스 토큰은 메모리에만 둔다. 리프레시 토큰은 httpOnly 쿠키라 FE가 모른다.
 * status: unknown(앱 시작 직후 재발급 확인 전) → authed / guest
 */
type SessionState = {
  accessToken?: string
  status: 'unknown' | 'authed' | 'guest'
  /**
   * 사용자가 직접 끝낸 세션(탈퇴 등)이면 true. 로그인 필요 화면이 로그인으로 보내지 않고
   * 화면이 옮겨 가기를 기다린다
   */
  leaving: boolean
  signIn: (accessToken: string) => void
  signOut: (options?: { leaving?: boolean }) => void
}

export const useSessionStore = create<SessionState>()((set) => ({
  accessToken: undefined,
  status: 'unknown',
  leaving: false,
  signIn: (accessToken) => set({ accessToken, status: 'authed', leaving: false }),
  signOut: (options) =>
    set({ accessToken: undefined, status: 'guest', leaving: options?.leaving ?? false }),
}))

export const getAccessToken = () => useSessionStore.getState().accessToken
