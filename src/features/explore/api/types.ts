import type { CursorPage, HourMinute, IsoDate } from '@/shared/api'

/** 백엔드 content·region·category·wish DTO (develop 868b41b) */
export type CategoryTab = 'festival' | 'place'
export type ContentKind = 'attraction' | 'festival' | 'restaurant' | 'lodging'
export type IoCode = 'INDOOR' | 'OUTDOOR' | 'MIXED'
export type FestivalStatusCode = 'ONGOING' | 'UPCOMING' | 'ENDED'
export type OpenStatusCode = 'open' | 'soon' | 'closed'
export type ContentSort = 'latest' | 'popular' | 'name'
export type ContentChip =
  | 'all'
  | 'ongoing'
  | 'weekend'
  | 'popular800'
  | 'open_now'
  | 'palace_village'
  | 'museum_exhibit'
  | 'view_park'
  | 'night'
  | 'with_kids'

export type ContentItemResponse = {
  id: number
  kind: ContentKind
  name: string
  regionName: string | null
  districtName: string | null
  address: string | null
  io: IoCode | null
  category: string | null
  thumbnailUrl: string | null
  lat: number
  lng: number
  liked: boolean
  startDate: IsoDate | null
  endDate: IsoDate | null
  /** 축제만 */
  status: FestivalStatusCode | null
  popularity: number
  /** 관광지만 */
  openStatus: OpenStatusCode | null
  openTime: HourMinute | null
  closeTime: HourMinute | null
  /** "월", "화" … */
  restDays: string[] | null
}

export type ContentListParams = {
  tab: CategoryTab
  q?: string
  regionId?: number
  categoryId?: number
  status?: FestivalStatusCode[]
  sort?: ContentSort
  chip?: ContentChip
  /** "swLat,swLng,neLat,neLng" 지도 범위 ("이 지역에서 다시 찾기") */
  bbox?: string
  cursor?: string
  size?: number
}

export type ContentListResponse = CursorPage<ContentItemResponse> & {
  counts: { festival: number; place: number }
  asOf: IsoDate
}

export type ContentAutocompleteResponse = {
  places: {
    id: number
    name: string
    regionName: string | null
    districtName: string | null
    category: string | null
    thumbnailUrl: string | null
    openStatus: OpenStatusCode | null
    closeTime: HourMinute | null
  }[]
  festivals: {
    id: number
    name: string
    regionName: string | null
    districtName: string | null
    thumbnailUrl: string | null
    startDate: IsoDate | null
    endDate: IsoDate | null
    status: FestivalStatusCode | null
  }[]
  regions: { regionId: number; name: string; parentName: string | null }[]
}

export type ContentLookupResponse = { items: ContentItemResponse[]; missingIds: number[] }

export type RegionListResponse = {
  regions: {
    id: number
    name: string
    festivalCount: number
    attractionCount: number
    children: { id: number; name: string; festivalCount: number; attractionCount: number }[]
  }[]
}

export type CategoryListResponse = {
  categories: { id: number; code: string; name: string; tab: CategoryTab }[]
}

export type WishListParams = {
  tab: CategoryTab
  hideEnded?: boolean
  hideClosedToday?: boolean
  cursor?: string
  size?: number
}
export type WishItemResponse = ContentItemResponse & { wishedAt: string; deleted: boolean }
export type WishListResponse = CursorPage<WishItemResponse> & {
  counts: { festival: number; place: number }
}
export type WishToggleResponse = { contentId: number; liked: boolean; wishCount: number }
