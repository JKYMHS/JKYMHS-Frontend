import type { IoCode } from '@/features/explore/api/types'
import type { HourMinute, IsoDate, IsoDateTime } from '@/shared/api'

/** 백엔드 recommendation·place·route DTO (develop 868b41b) */
export type Companion = 'alone' | 'couple' | 'friends' | 'kids' | 'parents'
export type ChildAgeGroup = 'INFANT' | 'ELEMENTARY' | 'TEEN'
export type MoveModeCode = 'walk' | 'transit' | 'taxi'
export type MealType = 'LUNCH' | 'DINNER'
export type RecommendationStatus = 'PENDING' | 'DONE' | 'FALLBACK' | 'FAILED'
export type RecommendationStep = 'QUEUED' | 'CANDIDATES' | 'COMPOSE' | 'HOURS' | 'ROUTES' | 'MEALS'

export type Origin = { name: string; address?: string | null; lat: number; lng: number }

export type QuotaResponse = {
  total: number
  used: number
  left: number
  /** 다음 초기화 시각 (KST 자정) */
  resetAt: string
  defaults: { companion: Companion | null; startTime: HourMinute | null }
}

export type RecommendationCreateRequest = {
  regionId: number
  districtIds?: number[]
  startDate: IsoDate
  endDate: IsoDate
  startTime?: HourMinute
  origin: Origin
  companion: Companion
  childAgeGroup?: ChildAgeGroup
  indoor?: boolean
  requiredContentIds?: number[]
  targetTripId?: number
  /**
   * 합의 정책(2026-11-24): true면 페이스 상한을 무시하고 꼭 포함할 장소를 모두 넣는다.
   * 백엔드 미반영 — 지금은 서버가 무시한다 (api-readiness overPace)
   */
  allowOverPace?: boolean
}

export type RecommendationAcceptedResponse = {
  requestId: number
  previousRequestId: number | null
  status: RecommendationStatus
  left: number
  pollAfterMs: number
  warnings: {
    contentId: number
    code: string
    availableFrom: IsoDate | null
    availableTo: IsoDate | null
  }[]
}

export type PlaceItem = {
  type: 'place'
  contentId: number
  name: string
  category: string | null
  io: IoCode | null
  thumbnailUrl: string | null
  lat: number
  lng: number
  startTime: HourMinute
  endTime: HourMinute
  stayMinutes: number
  reason: string | null
  isRequired: boolean
}
export type MoveItem = {
  type: 'move'
  mode: MoveModeCode
  minutes: number
  altMode: MoveModeCode | null
  altMinutes: number | null
  summary: string | null
  /** encoded polyline (정밀도 5) */
  polyline: string | null
  isEstimated: boolean
  distanceMeters: number
}
export type MealItem = {
  type: 'meal'
  mealType: MealType
  startTime: HourMinute
  endTime: HourMinute
  nearbyRestaurantCount: number
}
export type TimelineItem = PlaceItem | MoveItem | MealItem

export type CourseResponse = {
  courseId: string
  title: string
  summary: { places: number; moveMinutes: number }
  days: {
    dayNumber: number
    date: IsoDate
    origin: { name: string; lat: number; lng: number } | null
    items: TimelineItem[]
  }[]
}

export type RecommendationConditions = {
  regionId: number
  regionName: string
  districtIds: number[]
  districtNames: string[]
  startDate: IsoDate
  endDate: IsoDate
  startTime: HourMinute | null
  companion: Companion
  childAgeGroup: ChildAgeGroup | null
  indoor: boolean
  origin: { name: string; address: string | null; lat: number | null; lng: number | null }
}

export type RecommendationPending = {
  requestId: number
  status: 'PENDING'
  step: RecommendationStep
  stepIndex: number
  stepTotal: number
  pollAfterMs: number
  progress: { candidateCount: number; selectedCount: number } | null
}
export type RecommendationResult = {
  requestId: number
  status: 'DONE' | 'FALLBACK'
  isFallback: boolean
  indoorShortage: boolean
  previousRequestId: number | null
  expiresAt: IsoDateTime
  conditions: RecommendationConditions
  courses: CourseResponse[]
}
export type RecommendationFailed = {
  requestId: number
  status: 'FAILED'
  refunded: boolean
  reason: 'NOT_ENOUGH_CANDIDATES' | 'AI_UNAVAILABLE' | 'INTERNAL'
}
export type RecommendationStatusResponse =
  RecommendationPending | RecommendationResult | RecommendationFailed

export type RecommendationSaveRequest = {
  courseId: string
  target: {
    tripId?: number
    newTrip?: {
      title?: string
      startDate?: IsoDate
      endDate?: IsoDate
      companion?: Companion
      regionIds?: number[]
      origin?: Origin
    }
  }
  planName?: string
  makeConfirmed?: boolean
  mealSelections?: { dayNumber: number; mealType: MealType; contentId: number }[]
  removedContentIds?: number[]
}
export type RecommendationSaveResponse = { tripId: number; planId: number; isConfirmed: boolean }

/** 출발지 검색 (카카오 로컬을 서버가 대신 부른다) */
export type PlaceSearchResponse = {
  items: {
    placeId: string
    name: string
    address: string | null
    roadAddress: string | null
    category: string | null
    lat: number
    lng: number
  }[]
}
export type ReverseGeocodeResponse = { name: string; address: string; roadAddress: string | null }

export type RouteResponse = Omit<MoveItem, 'type'>
export type RouteCalculateRequest = {
  segments: { from: { lat: number; lng: number }; to: { lat: number; lng: number } }[]
  companion?: Companion
}
