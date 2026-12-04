import type { ChildAgeGroup, Companion, MoveModeCode, Origin } from '@/features/recommend/api/types'
import type { CursorPage, HourMinute, IsoDate, IsoDateTime } from '@/shared/api'

/** 백엔드 trip DTO (develop 868b41b) · FUNC-004, 003-09 */
export type TripFilter = 'all' | 'upcoming' | 'past' | 'unconfirmed'
export type TripSyncState = 'synced' | 'changed' | 'none'
export type CalendarState = 'new' | 'changed' | 'synced' | 'failed'
export type PlanSource = 'AI' | 'AI_RETRY' | 'MANUAL'
export type PlanWarning =
  | 'LUNCH_OVERLAP'
  | 'DINNER_OVERLAP'
  | 'AFTER_LAST_ENTRY'
  | 'AFTER_CLOSE'
  | 'REST_DAY'
  | 'OUT_OF_FESTIVAL'
export type VisitCheckStatus = 'PENDING' | 'DISMISSED' | 'DONE'

export type OriginResponse = { name: string; address: string | null; lat: number; lng: number }

export type TripSummaryResponse = {
  id: number
  title: string
  startDate: IsoDate
  endDate: IsoDate
  group: 'upcoming' | 'past'
  regions: { id: number; name: string }[]
  companion: Companion
  originName: string | null
  planCount: number
  confirmedPlan: { id: number; name: string; placeCount: number } | null
  visit: { checked: number; total: number } | null
  sync: TripSyncState
  thumbnailUrl: string | null
}
export type TripListResponse = CursorPage<TripSummaryResponse> & {
  counts: { all: number; upcoming: number; past: number; unconfirmed: number }
  visitCheckPending: { tripId: number; title: string; endDate: IsoDate } | null
}

export type TripCreateRequest = {
  title: string
  startDate: IsoDate
  endDate: IsoDate
  regionIds: number[]
  companion: Companion
  childAgeGroup?: ChildAgeGroup
  origin?: Origin
}
export type TripCreateResponse = { id: number; planId: number }

export type TripUpdateRequest = Partial<Omit<TripCreateRequest, 'origin'>> & {
  origin?: Origin
  clearOrigin?: boolean
  /** 기간을 줄일 때 범위 밖 항목을 지운다 */
  removeOutOfRangeItems?: boolean
}

export type PlanSummary = {
  id: number
  name: string
  source: PlanSource
  isConfirmed: boolean
  placeCount: number
  totalMoveMinutes: number
  createdAt: IsoDateTime
}
export type TripDetailResponse = {
  id: number
  title: string
  startDate: IsoDate
  endDate: IsoDate
  regions: { id: number; name: string; fullName: string }[]
  companion: Companion
  childAgeGroup: ChildAgeGroup | null
  origin: OriginResponse | null
  confirmedPlanId: number | null
  calendar: { calendarId: string | null; sync: TripSyncState } | null
  version: number
  plans: PlanSummary[]
}

export type TripTargetsResponse = {
  items: {
    id: number
    title: string
    startDate: IsoDate
    endDate: IsoDate
    planCount: number
    confirmedPlanId: number | null
    plans: { id: number; name: string; isConfirmed: boolean }[]
    days: { dayNumber: number; date: IsoDate }[]
    overlaps: boolean
    dateMatched: boolean
    selectable: boolean
  }[]
  defaultTripId: number | null
}

export type PlanMove = {
  mode: MoveModeCode
  minutes: number | null
  altMode: MoveModeCode | null
  altMinutes: number | null
  summary: string | null
  polyline: string | null
  isEstimated: boolean
}
export type PlanItem = {
  itemId: number
  contentId: number
  name: string
  address: string | null
  imageUrl: string | null
  category: string | null
  lat: number
  lng: number
  startTime: HourMinute | null
  endTime: HourMinute | null
  stayMinutes: number | null
  memo: string | null
  aiReason: string | null
  isRequired: boolean
  contentDeleted: boolean
  /** 앞 항목(첫 항목은 출발지)에서 이 항목까지의 이동 */
  move: PlanMove | null
  warnings: PlanWarning[]
  calendarState: CalendarState | null
}
export type PlanDetailResponse = {
  id: number
  tripId: number
  name: string
  source: PlanSource
  isConfirmed: boolean
  version: number
  totalMoveMinutes: number
  origin: OriginResponse | null
  days: {
    dayNumber: number
    date: IsoDate
    placeCount: number
    warningCount: number
    items: PlanItem[]
  }[]
}
export type PlanSaveRequest = {
  version: number
  name: string
  tripTitle?: string
  items: {
    itemId?: number
    contentId: number
    dayNumber: number
    sortOrder: number
    startTime?: HourMinute | null
    endTime?: HourMinute | null
    stayMinutes?: number | null
    memo?: string | null
  }[]
}
export type ItemAddRequest = { contentId: number; dayNumber: number; allowDuplicate?: boolean }
export type ItemAddResponse = {
  itemId: number
  tripTitle: string
  planName: string
  dayNumber: number
  sortOrder: number
  festivalOutOfRange: boolean
}

export type VisitCheckResponse = {
  tripId: number
  title: string
  status: VisitCheckStatus
  checked: number
  total: number
  days: {
    dayNumber: number
    date: IsoDate
    items: {
      itemId: number
      contentId: number
      name: string
      thumbnailUrl: string | null
      visited: boolean | null
      rating: number | null
    }[]
  }[]
}
export type VisitCheckSaveRequest = {
  items: { itemId: number; visited: boolean; rating?: number | null }[]
}
