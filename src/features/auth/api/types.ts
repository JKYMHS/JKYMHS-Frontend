/** 백엔드 auth·user DTO (develop 2a723ef). 바뀌면 MSW 핸들러와 함께 고친다 (TRD 5.1) */
export type OnboardingStatus = 'NOT_STARTED' | 'SKIPPED' | 'DONE'
export type VerificationPurpose = 'SIGNUP' | 'RESET_PASSWORD'

export type EmailSendRequest = { email: string; purpose: VerificationPurpose }
export type EmailSendResponse = { expiresIn: number; resendAfter: number }
export type EmailVerifyRequest = EmailSendRequest & { code: string }
export type EmailVerifyResponse = { verificationToken: string; expiresIn: number }

export type SignupRequest = {
  email: string
  verificationToken: string
  password: string
  consents: {
    age14: boolean
    terms: boolean
    privacy: boolean
    behaviorData: boolean
    emailNotification: boolean
    /** 백엔드 미반영 — 서버가 받게 되면 보낸다 (api-readiness signupLocationConsent) */
    location?: boolean
  }
}
export type LoginRequest = { email: string; password: string }
export type LoginResponse = { accessToken: string; onboardingStatus: OnboardingStatus }
export type ReissueResponse = { accessToken: string }
export type PasswordResetRequest = { email: string; verificationToken: string; newPassword: string }

export type GoogleLoginRequest = { code: string; redirectUri: string }
export type GoogleLoginResponse =
  | { result: 'LOGGED_IN' | 'SIGNED_UP'; accessToken: string; onboardingStatus: OnboardingStatus }
  | { result: 'LINK_REQUIRED'; linkToken: string; email: string }
export type GoogleLinkRequest = { linkToken: string; password: string }

export type GoogleAccount = { linked: boolean; email: string | null }
export type MemberMeResponse = {
  id: number
  email: string
  nickname: string
  hasPassword: boolean
  google: GoogleAccount
  onboardingStatus: OnboardingStatus
  createdAt: string
}
export type PasswordChangeRequest = { currentPassword: string; newPassword: string }
export type WithdrawSummaryResponse = {
  tripCount: number
  planCount: number
  wishCount: number
  calendarEventCount: number
}
export type WithdrawRequest = { password?: string; googleCode?: string; redirectUri?: string }
