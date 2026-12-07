import { http, HttpResponse } from 'msw'
import type {
  RecommendationCreateRequest,
  RecommendationStep,
} from '@/features/recommend/api/types'
import { MUST_VISIT_LIMIT } from '@/features/recommend/model/capacity'
import { daysBetween } from '@/shared/lib/date'
import { MOCK_TODAY } from '../db/clock'
import { buildCourses, conditionsOf, db, mockMove, nextId, seedOf } from '../db/state'
import { fail, notFound, requireAuth } from './utils'

const STEPS: RecommendationStep[] = ['CANDIDATES', 'COMPOSE', 'HOURS', 'ROUTES', 'MEALS']
/** 목업은 조회 한 번에 한 단계씩 나아간다 */
const POLL_MS = 1500

/** 목업에서 FALLBACK·실패를 보려면 출발지 이름에 넣는다 (개발용) */
const FALLBACK_HINT = '[fallback]'
const FAIL_HINT = '[fail]'

const left = () => db.quota.total - db.quota.used

/** 백엔드처럼 하루 최대 장소 수: 여유롭게 3, 알차게 5, 아이 동반이면 하나 줄인다 */
function maxPerDay(companion: RecommendationCreateRequest['companion']) {
  const max = db.preferences?.pace === 'packed' ? 5 : 3
  return companion === 'kids' ? max - 1 : max
}

function accept(body: RecommendationCreateRequest, previousId: number | null) {
  const required = new Set(body.requiredContentIds ?? []).size
  const days = daysBetween(body.startDate, body.endDate) + 1
  if (!body.allowOverPace && required > days * maxPerDay(body.companion)) {
    return fail(
      422,
      'PACE_CAPACITY_EXCEEDED',
      '꼭 포함할 장소가 여행 기간에 넣을 수 있는 수보다 많습니다.',
    )
  }
  if (left() <= 0) {
    return fail(429, 'AI_DAILY_LIMIT_EXCEEDED', '오늘 추천 횟수(10회)를 모두 사용했습니다.')
  }
  const id = nextId()
  const fallback = body.origin.name.includes(FALLBACK_HINT)
  db.recommendations.set(id, {
    id,
    body,
    previousId,
    polls: 0,
    fallback,
    fail: body.origin.name.includes(FAIL_HINT),
  })
  // 합의 정책(2026-11-24): FALLBACK은 횟수를 차감하지 않는다. 결과가 나올 때 되돌린다
  db.quota.used += 1
  const warnings = (body.requiredContentIds ?? []).flatMap((cid) => {
    const seed = seedOf(cid)
    if (!seed?.start || !seed.end) return []
    const outside = seed.end < body.startDate || seed.start > body.endDate
    return outside
      ? [
          {
            contentId: cid,
            code: 'OUT_OF_PERIOD',
            availableFrom: seed.start,
            availableTo: seed.end,
          },
        ]
      : []
  })
  return HttpResponse.json(
    {
      requestId: id,
      previousRequestId: previousId,
      status: 'PENDING',
      left: left(),
      pollAfterMs: POLL_MS,
      warnings,
    },
    { status: 202 },
  )
}

export const recommendHandlers = [
  http.get(
    '/api/recommendations/quota',
    ({ request }) =>
      requireAuth(request) ??
      HttpResponse.json({
        total: db.quota.total,
        used: db.quota.used,
        left: left(),
        resetAt: `${MOCK_TODAY}T24:00:00+09:00`,
        defaults: { companion: 'friends', startTime: '10:00' },
      }),
  ),
  http.post('/api/recommendations', async ({ request }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const body = (await request.json()) as RecommendationCreateRequest
    if ((body.requiredContentIds ?? []).length > MUST_VISIT_LIMIT) {
      return fail(
        400,
        'SCHEDULE_LIMIT_EXCEEDED',
        `꼭 포함할 장소는 최대 ${MUST_VISIT_LIMIT}개까지 고를 수 있습니다.`,
      )
    }
    return accept(body, null)
  }),
  http.get('/api/recommendations/:id', ({ request, params }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const rec = db.recommendations.get(Number(params.id))
    if (!rec) return notFound()
    if (rec.polls < STEPS.length) {
      const step = STEPS[rec.polls]
      if (!rec.stuck) rec.polls += 1
      return HttpResponse.json({
        requestId: rec.id,
        status: 'PENDING',
        step,
        stepIndex: STEPS.indexOf(step) + 1,
        stepTotal: STEPS.length,
        pollAfterMs: POLL_MS,
        progress: { candidateCount: 143, selectedCount: 26 },
      })
    }
    if (rec.fail) {
      if (rec.polls === STEPS.length) {
        db.quota.used -= 1
        rec.polls += 1
      }
      return HttpResponse.json({
        requestId: rec.id,
        status: 'FAILED',
        refunded: true,
        reason: 'AI_UNAVAILABLE',
      })
    }
    if (rec.fallback && rec.polls === STEPS.length) {
      db.quota.used -= 1
      rec.polls += 1
    }
    return HttpResponse.json({
      requestId: rec.id,
      status: rec.fallback ? 'FALLBACK' : 'DONE',
      isFallback: rec.fallback,
      indoorShortage: false,
      previousRequestId: rec.previousId,
      expiresAt: '2026-10-20T10:00:00',
      conditions: conditionsOf(rec),
      courses: buildCourses(rec),
    })
  }),
  http.post('/api/recommendations/:id/retry', ({ request, params }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const prev = db.recommendations.get(Number(params.id))
    if (!prev) return notFound()
    return accept(prev.body, prev.id)
  }),
  http.post('/api/recommendations/:id/save', async ({ request, params }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const rec = db.recommendations.get(Number(params.id))
    if (!rec) return notFound()
    const body = (await request.json()) as {
      target: { tripId?: number }
      makeConfirmed?: boolean
      planName?: string
    }
    const tripId = body.target.tripId ?? nextId()
    if (!body.target.tripId) {
      db.trips.push({
        id: tripId,
        title: '새 여행',
        startDate: rec.body.startDate,
        endDate: rec.body.endDate,
        regions: [{ id: rec.body.regionId, name: '서울', fullName: '서울' }],
        companion: rec.body.companion,
        childAgeGroup: null,
        origin: {
          name: rec.body.origin.name,
          address: rec.body.origin.address ?? null,
          lat: rec.body.origin.lat,
          lng: rec.body.origin.lng,
        },
        confirmedPlanId: null,
        calendar: null,
        sync: 'none',
        version: 1,
      })
    }
    const planId = nextId()
    db.plans.push({
      id: planId,
      tripId,
      name: body.planName ?? 'AI 추천',
      source: 'AI',
      version: 1,
      createdAt: `${MOCK_TODAY}T10:00:00`,
      days: [[]],
    })
    const trip = db.trips.find((t) => t.id === tripId)!
    const confirm = Boolean(body.makeConfirmed) || trip.confirmedPlanId === null
    if (confirm) trip.confirmedPlanId = planId
    return HttpResponse.json({ tripId, planId, isConfirmed: confirm })
  }),
  http.get('/api/places/search', ({ request }) => {
    const q = new URL(request.url).searchParams.get('q') ?? ''
    const all = [
      {
        placeId: 'k-1',
        name: '서울역',
        address: '서울 용산구 동자동 43-205',
        roadAddress: '서울 용산구 한강대로 405',
        category: '기차역',
        lat: 37.5547,
        lng: 126.9707,
      },
      {
        placeId: 'k-2',
        name: '서울역 공항철도',
        address: '서울 용산구 동자동',
        roadAddress: '서울 용산구 청파로 378',
        category: '지하철역',
        lat: 37.5536,
        lng: 126.9696,
      },
      {
        placeId: 'k-3',
        name: '김포공항',
        address: '서울 강서구 공항동',
        roadAddress: '서울 강서구 하늘길 112',
        category: '공항',
        lat: 37.5587,
        lng: 126.7945,
      },
      {
        placeId: 'k-4',
        name: '용산역',
        address: '서울 용산구 한강로3가',
        roadAddress: '서울 용산구 한강대로23길 55',
        category: '기차역',
        lat: 37.5298,
        lng: 126.9648,
      },
    ]
    return HttpResponse.json({ items: all.filter((p) => p.name.includes(q.trim())) })
  }),
  http.get('/api/places/reverse-geocode', () =>
    HttpResponse.json({
      name: '서울특별시청',
      address: '서울 중구 세종대로 110 근처',
      roadAddress: '서울 중구 세종대로 110',
    }),
  ),
  http.post('/api/routes', async ({ request }) => {
    const body = (await request.json()) as {
      segments: { from: { lat: number; lng: number }; to: { lat: number; lng: number } }[]
    }
    return HttpResponse.json({ routes: body.segments.map((s) => mockMove(s.from, s.to)) })
  }),
]
