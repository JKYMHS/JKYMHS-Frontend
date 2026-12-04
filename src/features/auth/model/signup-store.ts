import { create } from 'zustand'

/**
 * 회원가입 단계 사이에 넘기는 값. 비밀번호가 있어서 저장소에 남기지 않고 메모리에만 둔다.
 * 새로고침하면 1단계부터 다시 한다
 */
type SignupState = {
  email?: string
  password?: string
  verificationToken?: string
  /** 구글로 처음 들어와 계정이 이미 만들어진 경우(SIGNED_UP) — 약관 동의만 받는다 */
  google?: boolean
  set: (patch: Partial<Omit<SignupState, 'set' | 'clear'>>) => void
  clear: () => void
}

export const useSignupStore = create<SignupState>()((set) => ({
  set: (patch) => set(patch),
  clear: () =>
    set({ email: undefined, password: undefined, verificationToken: undefined, google: undefined }),
}))
