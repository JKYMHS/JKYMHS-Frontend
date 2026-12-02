import type { MemberMeResponse, OnboardingStatus } from '@/features/auth/api/types'
import type { ConsentType } from '@/features/consent/api/types'
import type { PreferenceSaveRequest } from '@/features/onboarding/api/types'
import type {
  CourseResponse,
  RecommendationConditions,
  RecommendationCreateRequest,
  TimelineItem,
} from '@/features/recommend/api/types'
import type {
  PlanItem,
  PlanSource,
  TripDetailResponse,
  TripSyncState,
} from '@/features/trip/api/types'
import { encodePolyline } from '@/shared/map/polyline'
import { contentSeeds, initialLikedIds, type ContentSeed } from './contents'

/**
 * MSW 목업 서버의 메모리 DB. 핸들러가 읽고 고친다.
 * 테스트는 매번 resetDb()로 처음 상태로 되돌린다 (src/test/setup.ts).
 */

export type MockPlan = {
  id: number
  tripId: number
  name: string
  source: PlanSource
  version: number
  createdAt: string
  /** 일차별 콘텐츠 id와 시작 시각 */
  days: { contentId: number; start: string; stay: number; memo?: string }[][]
}

export type MockTrip = Omit<TripDetailResponse, 'plans' | 'confirmedPlanId'> & {
  confirmedPlanId: number | null
  visit?: { checked: number; total: number }
  sync: TripSyncState
}

export type MockRecommendation = {
  id: number
  body: RecommendationCreateRequest
  previousId: number | null
  polls: number
  fallback: boolean
  fail: boolean
  /** 화면 확인용: 생성 중에서 멈춰 있다 (디자인 08) */
  stuck?: boolean
}

const DEMO_REQUEST: RecommendationCreateRequest = {
  regionId: 1,
  districtIds: [11, 12],
  startDate: '2026-10-24',
  endDate: '2026-10-25',
  startTime: '10:00',
  origin: { name: '서울역', address: '서울 용산구 한강대로 405', lat: 37.5547, lng: 126.9707 },
  companion: 'friends',
  indoor: false,
  requiredContentIds: [3],
}

/** 화면 목록(/__screens)에서 바로 여는 추천: 1 결과(09), 2 생성 중(08) */
function initialRecommendations() {
  const base = { previousId: null, fallback: false, fail: false, body: DEMO_REQUEST }
  return new Map<number, MockRecommendation>([
    [1, { ...base, id: 1, polls: 99 }],
    [2, { ...base, id: 2, polls: 2, stuck: true }],
  ])
}

type Db = {
  /** 리프레시 쿠키가 살아 있는지 (목업 서버는 쿠키 대신 이 값으로 본다) */
  loggedIn: boolean
  member: MemberMeResponse
  password: string
  preferences: PreferenceSaveRequest | null
  consents: Record<ConsentType, boolean>
  likedIds: Set<number>
  quota: { total: number; used: number }
  recommendations: Map<number, MockRecommendation>
  trips: MockTrip[]
  plans: MockPlan[]
  calendar: { linked: boolean; googleEmail: string; defaultCalendarId: string }
  calendarJobs: Map<number, { tripIds: number[]; polls: number; total: number }>
  nextId: number
  /** 이메일 인증 오입력 횟수 */
  verifyAttempts: number
}

function initialMember(status: OnboardingStatus = 'DONE'): MemberMeResponse {
  return {
    id: 1,
    email: 'minji@example.com',
    nickname: '김민지',
    hasPassword: true,
    google: { linked: true, email: 'minji@gmail.com' },
    onboardingStatus: status,
    createdAt: '2026-09-01T10:00:00',
  }
}

const day1 = [
  { contentId: 101, start: '10:00', stay: 90 },
  { contentId: 112, start: '11:45', stay: 60 },
  { contentId: 102, start: '14:00', stay: 60 },
  { contentId: 108, start: '15:20', stay: 60 },
  { contentId: 3, start: '18:00', stay: 120 },
]
const day2 = [
  { contentId: 107, start: '10:00', stay: 90 },
  { contentId: 113, start: '12:00', stay: 60 },
  { contentId: 103, start: '14:00', stay: 90 },
]

function initialTrips(): MockTrip[] {
  const seoulStation = {
    name: '서울역',
    address: '서울 용산구 한강대로 405',
    lat: 37.5547,
    lng: 126.9707,
  }
  return [
    {
      id: 1,
      title: '고궁과 정동 야행',
      startDate: '2026-10-24',
      endDate: '2026-10-25',
      regions: [
        { id: 11, name: '중구', fullName: '서울 중구' },
        { id: 12, name: '종로구', fullName: '서울 종로구' },
      ],
      companion: 'friends',
      childAgeGroup: null,
      origin: seoulStation,
      confirmedPlanId: 1,
      calendar: { calendarId: 'cal-trip', sync: 'synced' },
      sync: 'synced',
      version: 1,
    },
    {
      id: 2,
      title: '빛초롱 보러 가는 청계천',
      startDate: '2026-11-08',
      endDate: '2026-11-08',
      regions: [{ id: 11, name: '중구', fullName: '서울 중구' }],
      companion: 'couple',
      childAgeGroup: null,
      origin: null,
      confirmedPlanId: 4,
      calendar: { calendarId: 'cal-trip', sync: 'changed' },
      sync: 'changed',
      version: 1,
    },
    {
      id: 3,
      title: '부산 해운대 2박 3일',
      startDate: '2026-12-19',
      endDate: '2026-12-21',
      regions: [{ id: 2, name: '부산', fullName: '부산' }],
      companion: 'parents',
      childAgeGroup: null,
      origin: null,
      confirmedPlanId: null,
      calendar: null,
      sync: 'none',
      version: 1,
    },
    {
      id: 4,
      title: '가을 억새 하늘공원',
      startDate: '2026-10-11',
      endDate: '2026-10-11',
      regions: [{ id: 14, name: '마포구', fullName: '서울 마포구' }],
      companion: 'alone',
      childAgeGroup: null,
      origin: null,
      confirmedPlanId: 7,
      calendar: { calendarId: 'cal-trip', sync: 'synced' },
      sync: 'synced',
      version: 1,
      visit: { checked: 3, total: 4 },
    },
  ]
}

function initialPlans(): MockPlan[] {
  return [
    {
      id: 1,
      tripId: 1,
      name: '기본 코스',
      source: 'AI',
      version: 1,
      createdAt: '2026-10-18T09:00:00',
      days: [day1, day2],
    },
    {
      id: 2,
      tripId: 1,
      name: '비 오는 날 코스',
      source: 'AI_RETRY',
      version: 1,
      createdAt: '2026-10-19T09:00:00',
      days: [[day1[1], day1[3], day1[4]], [day2[2]]],
    },
    {
      id: 3,
      tripId: 1,
      name: '정동 중심 여유 코스',
      source: 'MANUAL',
      version: 1,
      createdAt: '2026-10-19T10:00:00',
      days: [[day1[3], day1[4]], [day2[0]]],
    },
    {
      id: 4,
      tripId: 2,
      name: '청계천 야경',
      source: 'AI',
      version: 1,
      createdAt: '2026-10-15T09:00:00',
      days: [
        [
          { contentId: 109, start: '17:00', stay: 60 },
          { contentId: 6, start: '18:30', stay: 90 },
        ],
      ],
    },
    {
      id: 5,
      tripId: 3,
      name: '기본 코스',
      source: 'MANUAL',
      version: 1,
      createdAt: '2026-10-10T09:00:00',
      days: [[], [], []],
    },
    {
      id: 6,
      tripId: 3,
      name: '바다 위주',
      source: 'MANUAL',
      version: 1,
      createdAt: '2026-10-11T09:00:00',
      days: [[], [], []],
    },
    {
      id: 7,
      tripId: 4,
      name: '기본 코스',
      source: 'AI',
      version: 1,
      createdAt: '2026-10-05T09:00:00',
      days: [
        [
          { contentId: 106, start: '10:00', stay: 120 },
          { contentId: 1, start: '13:00', stay: 120 },
        ],
      ],
    },
  ]
}

function createDb(): Db {
  return {
    loggedIn: true,
    member: initialMember(),
    password: 'tripseoulgo1',
    preferences: {
      styleIds: ['culture', 'food', 'nature'],
      pace: 'packed',
      timeOfDay: 'morning',
      accessible: false,
      pet: false,
    },
    consents: {
      AGE_14: true,
      TERMS: true,
      PRIVACY: true,
      LOCATION: true,
      BEHAVIOR_DATA: true,
      EMAIL_NOTIFICATION: false,
    },
    likedIds: new Set(initialLikedIds),
    quota: { total: 10, used: 3 },
    recommendations: initialRecommendations(),
    trips: initialTrips(),
    plans: initialPlans(),
    calendar: { linked: true, googleEmail: 'minji@gmail.com', defaultCalendarId: 'cal-trip' },
    calendarJobs: new Map(),
    nextId: 1000,
    verifyAttempts: 0,
  }
}

export let db = createDb()

export function resetDb() {
  db = createDb()
}

export function nextId() {
  return db.nextId++
}

export function seedOf(id: number): ContentSeed | undefined {
  return contentSeeds.find((s) => s.id === id)
}

// ── 일정 계산 도우미 ─────────────────────────────────────────────

function toMinutes(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}
function fromMinutes(total: number) {
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

/** 두 지점의 직선거리(m) */
export function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = Math.PI / 180
  const dLat = (b.lat - a.lat) * rad
  const dLng = (b.lng - a.lng) * rad
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2
  return Math.round(2 * 6371000 * Math.asin(Math.sqrt(h)))
}

/** 목업 이동: 1.2km 안이면 도보, 아니면 대중교통(택시 시간은 대안) — 합의 정책 003-03 */
export function mockMove(from: { lat: number; lng: number }, to: { lat: number; lng: number }) {
  const meters = distanceMeters(from, to)
  const walk = meters <= 1200
  const minutes = walk
    ? Math.max(3, Math.round(meters / 67))
    : Math.max(8, Math.round(meters / 250) + 6)
  return {
    mode: walk ? ('walk' as const) : ('transit' as const),
    minutes,
    altMode: walk ? null : ('taxi' as const),
    altMinutes: walk ? null : Math.max(5, Math.round(meters / 400) + 4),
    summary: walk ? null : '버스 1회',
    polyline: encodePolyline([from, to]),
    isEstimated: false,
    distanceMeters: meters,
  }
}

export function planItems(
  plan: MockPlan,
  dayIndex: number,
  origin: { lat: number; lng: number } | null,
): PlanItem[] {
  let prev = origin
  return plan.days[dayIndex].flatMap((slot, i) => {
    const seed = seedOf(slot.contentId)
    if (!seed) return []
    const move = prev ? mockMove(prev, seed) : null
    prev = seed
    return [
      {
        itemId: plan.id * 1000 + dayIndex * 100 + i,
        contentId: seed.id,
        name: seed.name,
        address: seed.address,
        imageUrl: null,
        category: seed.category,
        lat: seed.lat,
        lng: seed.lng,
        startTime: slot.start,
        endTime: fromMinutes(toMinutes(slot.start) + slot.stay),
        stayMinutes: slot.stay,
        memo: slot.memo ?? null,
        aiReason: null,
        isRequired: false,
        contentDeleted: false,
        move: move && {
          mode: move.mode,
          minutes: move.minutes,
          altMode: move.altMode,
          altMinutes: move.altMinutes,
          summary: move.summary,
          polyline: move.polyline,
          isEstimated: move.isEstimated,
        },
        warnings: [],
        calendarState: null,
      },
    ]
  })
}

// ── 추천 코스 ────────────────────────────────────────────────────

const REASONS: Record<number, string> = {
  101: '개장 직후라 덜 붐비고 10시 수문장 교대식을 볼 수 있어요',
  108: '정동야행 동선과 이어져 이동이 짧아요',
}

function dayItems(
  slots: typeof day1,
  origin: { lat: number; lng: number },
  required: number[],
  withMeals: boolean,
): TimelineItem[] {
  const items: TimelineItem[] = []
  let prev = origin
  slots.forEach((slot, i) => {
    const seed = seedOf(slot.contentId)!
    if (i > 0 || origin) items.push({ type: 'move', ...mockMove(prev, seed) })
    items.push({
      type: 'place',
      contentId: seed.id,
      name: seed.name,
      category: seed.category,
      io: seed.io ?? null,
      thumbnailUrl: null,
      lat: seed.lat,
      lng: seed.lng,
      startTime: slot.start,
      endTime: fromMinutes(toMinutes(slot.start) + slot.stay),
      stayMinutes: slot.stay,
      reason: REASONS[seed.id] ?? null,
      isRequired: required.includes(seed.id),
    })
    if (withMeals && i === 1)
      items.push({
        type: 'meal',
        mealType: 'LUNCH',
        startTime: '12:45',
        endTime: '13:45',
        nearbyRestaurantCount: 8,
      })
    if (withMeals && i === 3)
      items.push({
        type: 'meal',
        mealType: 'DINNER',
        startTime: '16:30',
        endTime: '17:30',
        nearbyRestaurantCount: 5,
      })
    prev = seed
  })
  return items
}

export function buildCourses(rec: MockRecommendation): CourseResponse[] {
  const { body } = rec
  const origin = { name: body.origin.name, lat: body.origin.lat, lng: body.origin.lng }
  const required = body.requiredContentIds ?? []
  const days = Math.max(
    1,
    Math.round((Date.parse(body.endDate) - Date.parse(body.startDate)) / 86400000) + 1,
  )
  const pool = [day1, day2, [day2[2], day1[1]], [day1[0], day1[2]]]
  const make = (index: number, title: string): CourseResponse => {
    const plan = Array.from({ length: days }, (_, d) => pool[(d + index) % pool.length])
    const dayList = plan.map((slots, d) => ({
      dayNumber: d + 1,
      date: new Date(Date.parse(body.startDate) + d * 86400000).toISOString().slice(0, 10),
      origin: d === 0 ? origin : null,
      items: dayItems(slots, origin, required, d === 0),
    }))
    const places = dayList.flatMap((d) => d.items.filter((it) => it.type === 'place')).length
    const moveMinutes = dayList
      .flatMap((d) => d.items)
      .reduce((sum, it) => sum + (it.type === 'move' ? it.minutes : 0), 0)
    return {
      courseId: `${rec.id}-${index}`,
      title,
      summary: { places, moveMinutes },
      days: dayList,
    }
  }
  return [make(0, '고궁과 정동 야행'), make(1, '박물관과 한옥 골목'), make(2, '여유로운 고궁 산책')]
}

export function conditionsOf(rec: MockRecommendation): RecommendationConditions {
  const { body } = rec
  return {
    regionId: body.regionId,
    regionName: body.regionId === 1 ? '서울' : '부산',
    districtIds: body.districtIds ?? [],
    districtNames: (body.districtIds ?? []).map((id) =>
      id === 11 ? '중구' : id === 12 ? '종로구' : '용산구',
    ),
    startDate: body.startDate,
    endDate: body.endDate,
    startTime: body.startTime ?? null,
    companion: body.companion,
    childAgeGroup: body.childAgeGroup ?? null,
    indoor: Boolean(body.indoor),
    origin: {
      name: body.origin.name,
      address: body.origin.address ?? null,
      lat: body.origin.lat,
      lng: body.origin.lng,
    },
  }
}
