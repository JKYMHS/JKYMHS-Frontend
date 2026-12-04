import type {
  ContentKind,
  FestivalStatusCode,
  IoCode,
  OpenStatusCode,
} from '@/features/explore/api/types'
import type { HourMinute, IsoDate } from '@/shared/api'

/** 상세 (FUNC-002-04) */
export type ContentDetailResponse = {
  id: number
  kind: ContentKind
  name: string
  regionName: string | null
  districtName: string | null
  address: string | null
  lat: number
  lng: number
  io: IoCode | null
  category: string | null
  thumbnailUrl: string | null
  images: string[]
  overview: string | null
  startDate: IsoDate | null
  endDate: IsoDate | null
  status: FestivalStatusCode | null
  eventPlace: string | null
  eventStartTime: HourMinute | null
  eventEndTime: HourMinute | null
  playtime: string | null
  operatingHours: string | null
  openTime: HourMinute | null
  closeTime: HourMinute | null
  lastEntryTime: HourMinute | null
  restDays: string[] | null
  restDateRaw: string | null
  openStatus: OpenStatusCode | null
  fee: string | null
  homepage: string | null
  contact: string | null
  host: string | null
  ageLimit: string | null
  eventProgram: string | null
  petAllowed: boolean | null
  popularity: number
  wishCount: number
  liked: boolean
  /** false면 상세 일부를 못 받아 기본 정보만 있다 (006-02) */
  detailAvailable: boolean
  isStale: boolean
}

/** 함께 가기 좋은 곳 (FUNC-002-09) */
export type NearbyPicksResponse = {
  items: {
    id: number
    kind: ContentKind
    name: string
    category: string | null
    thumbnailUrl: string | null
    lat: number
    lng: number
    distanceMeters: number
    walkMinutes: number
  }[]
}

/** 주변 식사·숙소 (FUNC-003-04, 10) */
export type NearbyType = 'RESTAURANT' | 'LODGING'
export type ContentNearbyResponse = {
  items: {
    id: number
    kind: ContentKind
    name: string
    address: string | null
    category: string | null
    thumbnailUrl: string | null
    lat: number
    lng: number
    distanceMeters: number
  }[]
  totalCount: number
  radiusMeters: number
}
