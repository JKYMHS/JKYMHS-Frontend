import type { FestivalStatus, IoType, OpenStatus } from '@/shared/ui'
import type { LatLng } from '@/shared/map'

/** 표·카드·지도가 쓰는 화면 모델. API 응답(ContentItemResponse)에서 만든다 (mappers.ts) */
type ContentBase = {
  id: number
  name: string
  /** "서울 중구" */
  region: string
  io?: IoType
  /** 대표 이미지. 없으면 thumb 색 */
  thumbnailUrl: string | null
  thumb: string
  position: LatLng
  liked: boolean
}

export type FestivalItem = ContentBase & {
  kind: 'festival'
  startDate: string
  endDate: string
  /** "10.23 – 10.25" */
  period: string
  status: FestivalStatus
  /** "D-4", "~D-5", "오늘까지", "종료" */
  dday: string
  popularity: number
}

export type AttractionItem = ContentBase & {
  kind: 'attraction'
  category: string
  openStatus: OpenStatus
  /** "~18:00", "월요일 휴무", "상시" */
  hours: string
  /** 쉬는 요일 ["월"] */
  restDays: string[]
}

export type ContentItem = FestivalItem | AttractionItem
