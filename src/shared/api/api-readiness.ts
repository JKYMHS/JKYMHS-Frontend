import { env } from '@/shared/config/env'

/**
 * 실제 서버가 지원하는지 판단하는 유일한 곳 (TRD 7장, CLAUDE.md).
 * 목업 모드에서는 MSW가 합의된 동작을 흉내 내므로 모두 켠다.
 * 백엔드가 기능을 반영하면 여기 값을 true로 바꾸고 TRD 7장 표를 고친다.
 */
const serverSupports = {
  /** allowOverPace와 일정 용량 초과 에러 — 합의 정책 2026-11-24 */
  overPace: false,
} as const

export type ServerFeature = keyof typeof serverSupports

export function isReady(feature: ServerFeature, mocking = env.apiMocking) {
  return mocking || serverSupports[feature]
}
