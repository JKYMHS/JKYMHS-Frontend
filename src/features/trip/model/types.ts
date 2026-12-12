import type { LatLng, RouteMode } from '@/shared/map'
import type { SyncState } from '@/shared/ui'

export type CourseDay = { day: number; date: string; weekday: string }

export type CourseStop = {
  kind: 'place'
  id: string
  contentId: number
  n: number
  time: string
  name: string
  meta: string
  reason?: string
  tag?: string
  /** 대표 이미지 주소. 없으면 자리 색만 보인다 */
  thumbnailUrl?: string
  position: LatLng
}
export type CourseMove = {
  kind: 'move'
  mode: Exclude<RouteMode, 'temp' | 'progress'>
  label: string
  /** 지도에 그릴 선 (서버 encoded polyline을 푼 것). 없으면 직선 */
  path?: LatLng[]
}
export type CourseMeal = {
  kind: 'meal'
  mealType: 'LUNCH' | 'DINNER'
  time: string
  label: string
  link: string
  /** 고른 음식점. 고르면 저장·캘린더 업로드에 포함된다 (PRD 003-10) */
  picked?: { contentId: number; name: string }
  /** 주변 음식점 찾을 기준 좌표 (바로 앞 장소) */
  near?: LatLng
}
export type CourseItem = CourseStop | CourseMove | CourseMeal

export type Course = {
  title: string
  conditions: string
  summary: { places: number; moveTime: string }
  days: CourseDay[]
  /** 일차별 타임라인 */
  timeline: Record<number, CourseItem[]>
  /** 출발지 (첫날 첫 이동의 시작) */
  origin?: LatLng
}

export type TripGroup = 'upcoming' | 'past'

export type TripSummary = {
  id: number
  title: string
  subtitle: string
  /** 아직 확정 전이면 부제를 경고 색으로 */
  unconfirmed?: boolean
  period: string
  planCount: number
  sync: SyncState
  dday: string
  group: TripGroup
  thumb: string
}

export type PlanStatus = '확정' | '초안'

export type TripPlan = {
  id: number
  name: string
  status: PlanStatus
  places: number
  moveTime: string
  origin: string
}

export type EditItem = {
  /** 화면 안 식별자 (저장 전 새 항목은 itemId가 없다) */
  id: string
  /** 서버 항목 id. 새로 담은 곳은 없다 */
  itemId?: number
  contentId: number
  name: string
  time: string
  warning?: string
  /** 항목 메뉴 "메모 추가"로 남긴 메모 */
  memo?: string
  position: LatLng
}

/** 일정 편집 "장소 추가" 후보 */
export type AddPlaceSource = 'liked' | 'search' | 'nearby'
export type AddPlaceCandidate = {
  /** 콘텐츠 id */
  id: number
  name: string
  meta: string
  /** 기본 체류 시간(분) */
  stay: number
  position: LatLng
}

export type CalendarItem = {
  id: string
  day: number
  start: string
  end: string
  duration: string
  name: string
  state: 'new' | 'changed' | 'synced'
  /** 캘린더 미리보기에 쓰는 짧은 이름 */
  shortName?: string
}
