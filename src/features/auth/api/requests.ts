import { api } from '@/shared/api'
import type * as T from './types'

/** FUNC-001 회원관리 API (TRD 7장) */
export const authApi = {
  sendEmailCode: (body: T.EmailSendRequest) =>
    api.post<T.EmailSendResponse>('/api/auth/email/send', body),
  verifyEmailCode: (body: T.EmailVerifyRequest) =>
    api.post<T.EmailVerifyResponse>('/api/auth/email/verify', body),
  signup: (body: T.SignupRequest) => api.post<T.LoginResponse>('/api/auth/signup', body),
  login: (body: T.LoginRequest) => api.post<T.LoginResponse>('/api/auth/login', body),
  logout: () => api.post<void>('/api/auth/logout'),
  resetPassword: (body: T.PasswordResetRequest) => api.post<void>('/api/auth/password/reset', body),
  googleLogin: (body: T.GoogleLoginRequest) =>
    api.post<T.GoogleLoginResponse>('/api/auth/google', body),
  googleLink: (body: T.GoogleLinkRequest) =>
    api.post<T.LoginResponse>('/api/auth/google/link', body),
}

export const memberApi = {
  me: () => api.get<T.MemberMeResponse>('/api/members/me'),
  changeNickname: (nickname: string) =>
    api.patch<T.MemberMeResponse>('/api/members/me', { nickname }),
  linkGoogle: (body: T.GoogleLoginRequest) =>
    api.post<{ google: T.GoogleAccount }>('/api/members/me/google', body),
  unlinkGoogle: () => api.delete<void>('/api/members/me/google'),
  changePassword: (body: T.PasswordChangeRequest) =>
    api.patch<{ accessToken: string }>('/api/members/me/password', body),
  setPassword: (newPassword: string) => api.post<void>('/api/members/me/password', { newPassword }),
  withdrawSummary: () => api.get<T.WithdrawSummaryResponse>('/api/members/me/withdraw-summary'),
  withdraw: (body: T.WithdrawRequest) => api.delete<void>('/api/members/me', { data: body }),
}
