import { HttpResponse } from 'msw'
import type { ErrorCode } from '@/shared/api'
import { db } from '../db/state'

export const MOCK_ACCESS_TOKEN = 'mock-access-token'

/** 백엔드 ErrorResponse 형식으로 실패를 돌려준다 */
export function fail(status: number, code: ErrorCode, message: string) {
  return HttpResponse.json(
    { code, message, status, timestamp: new Date().toISOString(), description: null },
    { status },
  )
}

/** description(서버가 덧붙이는 설명)까지 넣어 실패를 돌려준다 */
export function failWith(status: number, code: ErrorCode, message: string, description: string) {
  return HttpResponse.json(
    { code, message, status, timestamp: new Date().toISOString(), description },
    { status },
  )
}

/** 로그인 필요 API: 액세스 토큰이 없거나 세션이 끝났으면 401 */
export function requireAuth(request: Request) {
  const header = request.headers.get('Authorization')
  if (!db.loggedIn || header !== `Bearer ${MOCK_ACCESS_TOKEN}`) {
    return fail(401, 'UNAUTHORIZED', '인증이 필요합니다.')
  }
  return undefined
}

/** 커서는 목업에서 시작 위치(offset)를 문자열로 쓴다 */
export function paginate<T>(items: T[], cursor: string | null, size: number) {
  const start = cursor ? Number(cursor) : 0
  const page = items.slice(start, start + size)
  const hasNext = start + size < items.length
  return { items: page, nextCursor: hasNext ? String(start + size) : null, hasNext }
}

export const notFound = () => fail(404, 'RESOURCE_NOT_FOUND', '요청한 리소스를 찾을 수 없습니다.')
