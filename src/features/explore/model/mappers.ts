import { festivalDday, formatPeriod, weekdayName } from '@/shared/lib/date'
import type { FestivalStatus, IoType } from '@/shared/ui'
import type { ContentItemResponse, FestivalStatusCode, IoCode } from '../api/types'
import type { ContentItem } from './types'

const THUMBS = ['#DCE3E8', '#E3E8EC', '#D6DEE4', '#E8ECEF']

export const IO_LABEL: Record<IoCode, IoType> = {
  INDOOR: '실내',
  OUTDOOR: '실외',
  MIXED: '실내·실외',
}
export const STATUS_LABEL: Record<FestivalStatusCode, FestivalStatus> = {
  ONGOING: '진행중',
  UPCOMING: '예정',
  ENDED: '종료',
}

export function regionLabel(dto: { regionName: string | null; districtName: string | null }) {
  return [dto.regionName, dto.districtName].filter(Boolean).join(' ')
}

/** 관광지 오늘 운영 표시: 쉬는 날이면 "월요일 휴무", 아니면 "~18:00" */
export function hoursLabel(dto: ContentItemResponse, today: string) {
  const restToday = dto.restDays?.includes(weekdayName(today))
  if (dto.openStatus === 'closed' && restToday) return `${weekdayName(today)}요일 휴무`
  if (dto.closeTime) return `~${dto.closeTime}`
  return '상시'
}

/** API 응답 → 표·지도 화면 모델 (today는 KST 날짜, D-day 계산용) */
export function toContentItem(dto: ContentItemResponse, today: string): ContentItem {
  const base = {
    id: dto.id,
    name: dto.name,
    region: regionLabel(dto),
    io: dto.io ? IO_LABEL[dto.io] : undefined,
    thumbnailUrl: dto.thumbnailUrl,
    thumb: THUMBS[dto.id % THUMBS.length],
    position: { lat: dto.lat, lng: dto.lng },
    liked: dto.liked,
  }
  if (dto.kind === 'festival') {
    const start = dto.startDate ?? today
    const end = dto.endDate ?? start
    return {
      ...base,
      kind: 'festival',
      startDate: start,
      endDate: end,
      period: formatPeriod(start, end),
      status: STATUS_LABEL[dto.status ?? 'UPCOMING'],
      dday: festivalDday(start, end, today),
      popularity: dto.popularity,
    }
  }
  return {
    ...base,
    kind: 'attraction',
    category: dto.category ?? '',
    openStatus: dto.openStatus ?? 'open',
    hours: hoursLabel(dto, today),
    restDays: dto.restDays ?? [],
  }
}
