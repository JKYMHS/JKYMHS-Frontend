import type { CourseResponse, MoveItem } from '@/features/recommend/api/types'
import { daysBetween, formatMonthDay, formatPeriod, weekdayName } from '@/shared/lib/date'
import { durationLabel } from '@/shared/lib/time'
import { decodePolyline, type LatLng, type RouteMode } from '@/shared/map'
import type { PlanDetailResponse, PlanMove, PlanSource, TripSummaryResponse } from '../api/types'
import { COMPANION_LABEL } from './options'
import type {
  Course,
  CourseDay,
  CourseItem,
  CourseStop,
  EditItem,
  TripPlan,
  TripSummary,
} from './types'

const MODE_LABEL = { walk: '도보', transit: '대중교통', taxi: '택시' } as const

/**
 * 이동 구간 표시 (PRD 003-03): "대중교통 35분 · 택시 20분".
 * 대중교통은 노선 요약이 있으면 그걸 쓰고, 경로 API가 실패해 추정했으면 "예상 시간"을 붙인다
 */
export function moveLabel(
  move: Pick<MoveItem, 'mode' | 'altMode' | 'summary' | 'isEstimated'> & {
    minutes: number | null
    altMinutes: number | null
  },
) {
  const main = move.mode === 'transit' && move.summary ? move.summary : MODE_LABEL[move.mode]
  let label = `${main} ${move.minutes ?? '-'}분`
  if (move.altMode && move.altMinutes)
    label += ` · ${MODE_LABEL[move.altMode]} ${move.altMinutes}분`
  if (move.isEstimated) label += ' · 예상 시간'
  return label
}

/** "1:12" (총 이동 시간) */
export function hourMinute(minutes: number) {
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`
}

export function courseDay(dayNumber: number, date: string): CourseDay {
  return { day: dayNumber, date: formatMonthDay(date), weekday: weekdayName(date) }
}

function movePath(polyline: string | null) {
  return polyline ? decodePolyline(polyline) : undefined
}

const MEAL_LABEL = { LUNCH: '점심', DINNER: '저녁' } as const

/** 추천 결과 코스 → 타임라인·지도 화면 모델 (FUNC-003-02~04, 10) */
export function courseFromResponse(course: CourseResponse, conditions: string): Course {
  const timeline: Record<number, CourseItem[]> = {}
  course.days.forEach((d) => {
    let n = 0
    let last: LatLng | undefined = d.origin ?? undefined
    timeline[d.dayNumber] = d.items.map((item, i): CourseItem => {
      if (item.type === 'move') {
        return {
          kind: 'move',
          mode: item.mode,
          label: moveLabel(item),
          path: movePath(item.polyline),
        }
      }
      if (item.type === 'meal') {
        return {
          kind: 'meal',
          mealType: item.mealType,
          time: item.startTime,
          label: `${MEAL_LABEL[item.mealType]} 시간 · 60분`,
          link: `주변 음식점 ${item.nearbyRestaurantCount}곳 보기`,
          near: last,
        }
      }
      n += 1
      last = { lat: item.lat, lng: item.lng }
      return {
        kind: 'place',
        id: `${d.dayNumber}-${i}`,
        contentId: item.contentId,
        n,
        time: item.startTime,
        name: item.name,
        meta: [item.category, durationLabel(item.stayMinutes)].filter(Boolean).join(' · '),
        reason: item.reason ?? undefined,
        tag: item.isRequired ? '꼭 포함' : undefined,
        thumbnailUrl: item.thumbnailUrl ?? undefined,
        position: { lat: item.lat, lng: item.lng },
      }
    })
  })
  const first = course.days[0]
  return {
    title: course.title,
    conditions,
    summary: { places: course.summary.places, moveTime: hourMinute(course.summary.moveMinutes) },
    days: course.days.map((d) => courseDay(d.dayNumber, d.date)),
    timeline,
    origin: first?.origin ?? undefined,
  }
}

function planMoveItem(move: PlanMove): CourseItem {
  return { kind: 'move', mode: move.mode, label: moveLabel(move), path: movePath(move.polyline) }
}

/** 일정안 상세 → 타임라인·지도 화면 모델 (여행 상세 미리보기, 내 여행 지도) */
export function courseFromPlan(plan: PlanDetailResponse, title = plan.name): Course {
  const timeline: Record<number, CourseItem[]> = {}
  plan.days.forEach((d) => {
    timeline[d.dayNumber] = d.items.flatMap((item, i) => {
      const stop: CourseStop = {
        kind: 'place',
        id: String(item.itemId),
        contentId: item.contentId,
        n: i + 1,
        time: item.startTime ?? '',
        name: item.name,
        meta: [item.category, item.stayMinutes ? durationLabel(item.stayMinutes) : null]
          .filter(Boolean)
          .join(' · '),
        reason: item.aiReason ?? undefined,
        thumbnailUrl: item.imageUrl ?? undefined,
        position: { lat: item.lat, lng: item.lng },
      }
      // 첫 항목의 이동은 출발지에서 오는 길이라 첫날만 그린다
      const move = item.move && (i > 0 || d.dayNumber === 1) ? [planMoveItem(item.move)] : []
      return [...move, stop]
    })
  })
  return {
    title,
    conditions: '',
    summary: {
      places: plan.days.reduce((n, d) => n + d.placeCount, 0),
      moveTime: hourMinute(plan.totalMoveMinutes),
    },
    days: plan.days.map((d) => courseDay(d.dayNumber, d.date)),
    timeline,
    origin: plan.origin ?? undefined,
  }
}

/** 일정안 상세 → 일정 편집 항목 (FUNC-004-02) */
export function editDaysFromPlan(plan: PlanDetailResponse): Record<number, EditItem[]> {
  const WARNING_TEXT: Record<string, string> = {
    LUNCH_OVERLAP: '점심 시간과 겹쳐요',
    DINNER_OVERLAP: '저녁 시간과 겹쳐요',
    AFTER_LAST_ENTRY: '입장 마감 뒤에 도착해요',
    AFTER_CLOSE: '문 닫는 시간을 넘겨요',
    REST_DAY: '이날은 쉬는 날이에요',
    OUT_OF_FESTIVAL: '축제 기간이 아니에요',
  }
  return Object.fromEntries(
    plan.days.map((d) => [
      d.dayNumber,
      d.items.map((item) => ({
        id: String(item.itemId),
        itemId: item.itemId,
        contentId: item.contentId,
        name: item.name,
        time: `${item.startTime ?? '10:00'} – ${item.endTime ?? item.startTime ?? '11:00'}`,
        warning: item.warnings[0] ? WARNING_TEXT[item.warnings[0]] : undefined,
        memo: item.memo ?? undefined,
        position: { lat: item.lat, lng: item.lng },
      })),
    ]),
  )
}

/** 지도에 그릴 일차별 경로: 정류장 좌표 + 구간 선 */
export function courseRoutes(course: Course) {
  return course.days.map((d) => {
    const items = course.timeline[d.day] ?? []
    const stops = items.flatMap((i) => (i.kind === 'place' ? [i.position] : []))
    const segments: { path: LatLng[]; mode: RouteMode }[] = []
    let prev: LatLng | undefined = d.day === 1 ? course.origin : undefined
    let pending: { mode: RouteMode; path?: LatLng[] } | undefined
    items.forEach((item) => {
      if (item.kind === 'move') pending = { mode: item.mode, path: item.path }
      if (item.kind !== 'place') return
      if (prev) {
        segments.push({
          mode: pending?.mode ?? 'transit',
          path: pending?.path ?? [prev, item.position],
        })
      }
      pending = undefined
      prev = item.position
    })
    return { day: d.day, stops, segments }
  })
}

const SOURCE_LABEL: Record<PlanSource, string> = {
  AI: 'AI 추천',
  AI_RETRY: 'AI 다시 추천',
  MANUAL: '직접 만듦',
}

/** 여행 상세 일정안 행 */
export function toTripPlan(p: {
  id: number
  name: string
  source: PlanSource
  isConfirmed: boolean
  placeCount: number
  totalMoveMinutes: number
  createdAt: string
}): TripPlan {
  return {
    id: p.id,
    name: p.name,
    status: p.isConfirmed ? '확정' : '초안',
    places: p.placeCount,
    moveTime: hourMinute(p.totalMoveMinutes),
    origin: `${formatMonthDay(p.createdAt.slice(0, 10))} ${SOURCE_LABEL[p.source]}`,
  }
}

const THUMBS = ['#E3E8EC', '#D6DEE4', '#E8ECEF', '#DCE3E8']

/** 여행 D-day: 다가오면 "D-5", 여행 중 "여행 중", 지나면 "완료" */
export function tripDday(start: string, end: string, today: string) {
  if (today < start) return `D-${daysBetween(today, start)}`
  if (today <= end) return '여행 중'
  return '완료'
}

/** 내 여행 목록 행 (FUNC-004-03) */
export function toTripSummary(t: TripSummaryResponse, today: string): TripSummary {
  const region = t.regions[0]?.name ?? ''
  const tail = t.visit
    ? `방문 ${t.visit.checked}/${t.visit.total}`
    : t.confirmedPlan
      ? `확정: ${t.confirmedPlan.name}`
      : '아직 확정 전'
  return {
    id: t.id,
    title: t.title,
    subtitle: [region, COMPANION_LABEL[t.companion], tail].filter(Boolean).join(' · '),
    unconfirmed: !t.confirmedPlan,
    period: formatPeriod(t.startDate, t.endDate),
    planCount: t.planCount,
    sync: t.sync,
    dday: tripDday(t.startDate, t.endDate, today),
    group: t.group,
    thumb: THUMBS[t.id % THUMBS.length],
  }
}
