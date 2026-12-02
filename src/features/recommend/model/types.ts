import type { ChildAgeGroup, Companion, Origin } from '../api/types'

export type RegionOption = { id: string; name: string; festivals: number; attractions: string }

export type CalendarDay = {
  /** 날짜 숫자 */
  day: number
  /** "2026-10-24" 형식 키 */
  key: string
  /** 이번 달이 아닌 날 */
  outside?: boolean
  today?: boolean
}

export type DepartureOption = { id: string; name: string; address: string }

export type CompanionOption = { id: string; name: string; description: string }

export type MustVisitPlace = {
  /** 콘텐츠 id */
  id: number
  name: string
  meta: string
  period: string
  /** 여행 기간과 맞지 않을 때 안내 */
  warning?: string
}

/** 추천 요청 5단계에서 고른 값 (TRD 8장 useRecommendDraftStore) */
export type RecommendDraft = {
  regionId?: number
  districtIds: number[]
  start?: string
  end?: string
  startTime: string
  origin?: Origin & { current?: boolean }
  companion?: Companion
  childAgeGroup?: ChildAgeGroup
  indoor: boolean
  mustVisitIds: number[]
  /** true면 페이스 상한을 무시하고 꼭 포함할 장소를 모두 넣는다 (PRD 003-01 [이대로 짜기]) */
  allowOverPace: boolean
  /** 여행 상세 "AI로 추천받기"로 들어오면 그 여행 (같은 여행의 새 일정안으로 저장) */
  targetTripId?: number
}
