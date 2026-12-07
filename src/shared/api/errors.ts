import { isAxiosError } from 'axios'

/** 백엔드 ErrorCode 이름 (PRD 8.2). 모르는 코드가 와도 string으로 받는다 */
export type ErrorCode =
  | 'INVALID_INPUT'
  | 'VERIFICATION_CODE_MISMATCH'
  | 'INVALID_CURSOR'
  | 'SCHEDULE_LIMIT_EXCEEDED'
  | 'REQUIRED_CONSENT_CANNOT_REVOKE'
  | 'PLAN_NOT_CONFIRMED'
  | 'CALENDAR_PERMISSION_DENIED'
  | 'CALENDAR_NOT_WRITABLE'
  | 'UNAUTHORIZED'
  | 'EMAIL_NOT_VERIFIED'
  | 'INVALID_CREDENTIALS'
  | 'INVALID_REFRESH_TOKEN'
  | 'GOOGLE_AUTH_FAILED'
  | 'INVALID_LINK_PASSWORD'
  | 'INVALID_CURRENT_PASSWORD'
  | 'IDENTITY_VERIFICATION_FAILED'
  | 'CALENDAR_AUTH_EXPIRED'
  | 'FORBIDDEN'
  | 'CALENDAR_NOT_LINKED'
  | 'RESOURCE_NOT_FOUND'
  | 'GOOGLE_NOT_LINKED'
  | 'METHOD_NOT_ALLOWED'
  | 'EMAIL_ALREADY_EXISTS'
  | 'GOOGLE_ONLY_ACCOUNT'
  | 'GOOGLE_ACCOUNT_ALREADY_LINKED'
  | 'PASSWORD_ALREADY_SET'
  | 'PASSWORD_REQUIRED_FOR_UNLINK'
  | 'ONBOARDING_ALREADY_DONE'
  | 'CURSOR_VERSION_MISMATCH'
  | 'SCHEDULE_VERSION_CONFLICT'
  | 'SCHEDULE_ITEM_DUPLICATE'
  | 'LAST_PLAN_CANNOT_DELETE'
  | 'VISIT_CHECK_NOT_AVAILABLE'
  | 'CALENDAR_SYNC_IN_PROGRESS'
  | 'VERIFICATION_CODE_EXPIRED'
  | 'PLAN_EXCEEDS_TRIP_PERIOD'
  | 'PACE_CAPACITY_EXCEEDED'
  | 'SCHEDULE_ALREADY_ENDED'
  | 'LOGIN_LOCKED'
  | 'TOO_MANY_REQUESTS'
  | 'CODE_RESEND_COOLDOWN'
  | 'AI_DAILY_LIMIT_EXCEEDED'
  | 'INTERNAL_SERVER_ERROR'
  | 'MAIL_SEND_FAILED'
  | 'GOOGLE_SERVER_ERROR'
  | 'EXTERNAL_API_ERROR'
  | 'SERVICE_UNAVAILABLE'
  | 'AI_SERVICE_UNAVAILABLE'
  /** FE 전용: 응답을 받지 못함 */
  | 'NETWORK_ERROR'

/** 서버 에러 응답 본문 (TRD 5.3) */
export type ErrorBody = {
  code: string
  message: string
  status: number
  timestamp?: string
  description?: string
}

const FALLBACK_MESSAGE = '잠시 후 다시 시도해주세요.'

/** 모든 API 실패를 이 형태로 바꾼다. 화면은 code로 분기하고 message를 그대로 보여 준다 */
export class AppError extends Error {
  readonly code: ErrorCode | (string & {})
  readonly status: number
  readonly description?: string

  constructor(body: ErrorBody) {
    super(body.message)
    this.name = 'AppError'
    this.code = body.code
    this.status = body.status
    this.description = body.description
  }

  is(...codes: ErrorCode[]) {
    return codes.includes(this.code as ErrorCode)
  }
}

/** 응답 본문에 code가 없을 때(프록시 오류 등) HTTP 상태로 대신 정한다 */
function codeOfStatus(status: number): ErrorCode {
  if (status === 401) return 'UNAUTHORIZED'
  if (status === 403) return 'FORBIDDEN'
  if (status === 404) return 'RESOURCE_NOT_FOUND'
  if (status === 429) return 'TOO_MANY_REQUESTS'
  if (status === 503) return 'SERVICE_UNAVAILABLE'
  if (status >= 500) return 'INTERNAL_SERVER_ERROR'
  return 'INVALID_INPUT'
}

function isErrorBody(data: unknown): data is ErrorBody {
  return (
    typeof data === 'object' &&
    data !== null &&
    typeof (data as ErrorBody).code === 'string' &&
    typeof (data as ErrorBody).message === 'string'
  )
}

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error
  if (isAxiosError(error)) {
    const status = error.response?.status
    if (status === undefined) {
      return new AppError({
        code: 'NETWORK_ERROR',
        status: 0,
        message: '네트워크 연결을 확인해주세요.',
      })
    }
    const data = error.response?.data
    if (isErrorBody(data)) return new AppError({ ...data, status })
    return new AppError({ code: codeOfStatus(status), status, message: FALLBACK_MESSAGE })
  }
  return new AppError({ code: 'INTERNAL_SERVER_ERROR', status: 0, message: FALLBACK_MESSAGE })
}
