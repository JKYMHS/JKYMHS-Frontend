import { env } from '@/shared/config/env'

/** 목업 데이터의 "오늘". 디자인 예시(10월 셋째 주)에 맞춘다 (src/mocks) */
export const MOCK_TODAY = '2026-10-19'

/** KST 기준 오늘 "YYYY-MM-DD" (TRD 5.1) */
export function todayKst(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(now)
}

/** 화면에서 쓰는 오늘. 목업 모드면 목업 데이터의 날짜, 실제 서버면 KST 오늘 */
export function appToday() {
  return env.apiMocking ? MOCK_TODAY : todayKst()
}
