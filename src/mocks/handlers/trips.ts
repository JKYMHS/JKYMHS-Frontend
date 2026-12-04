import { http, HttpResponse } from 'msw'
import type {
  ItemAddRequest,
  PlanSaveRequest,
  TripCreateRequest,
  TripSummaryResponse,
  TripUpdateRequest,
  VisitCheckSaveRequest,
} from '@/features/trip/api/types'
import { MOCK_TODAY } from '../db/clock'
import { db, nextId, planItems, seedOf, type MockPlan, type MockTrip } from '../db/state'
import { fail, notFound, paginate, requireAuth } from './utils'

const dayCount = (t: { startDate: string; endDate: string }) =>
  Math.round((Date.parse(t.endDate) - Date.parse(t.startDate)) / 86400000) + 1

const plansOf = (tripId: number) => db.plans.filter((p) => p.tripId === tripId)
const placeCount = (p: MockPlan) => p.days.reduce((n, d) => n + d.length, 0)

function summary(t: MockTrip): TripSummaryResponse {
  const confirmed = db.plans.find((p) => p.id === t.confirmedPlanId)
  return {
    id: t.id,
    title: t.title,
    startDate: t.startDate,
    endDate: t.endDate,
    group: t.endDate < MOCK_TODAY ? 'past' : 'upcoming',
    regions: t.regions.map((r) => ({ id: r.id, name: r.name })),
    companion: t.companion,
    originName: t.origin?.name ?? null,
    planCount: plansOf(t.id).length,
    confirmedPlan: confirmed
      ? { id: confirmed.id, name: confirmed.name, placeCount: placeCount(confirmed) }
      : null,
    visit: t.visit ?? null,
    sync: t.sync,
    thumbnailUrl: null,
  }
}

function detail(t: MockTrip) {
  return {
    ...t,
    plans: plansOf(t.id).map((p) => ({
      id: p.id,
      name: p.name,
      source: p.source,
      isConfirmed: p.id === t.confirmedPlanId,
      placeCount: placeCount(p),
      totalMoveMinutes: planItemsOf(p, t).reduce((n, i) => n + (i.move?.minutes ?? 0), 0),
      createdAt: p.createdAt,
    })),
  }
}

function planItemsOf(p: MockPlan, t: MockTrip) {
  return p.days.flatMap((_, d) => planItems(p, d, d === 0 ? t.origin : null))
}

function planDetail(p: MockPlan) {
  const t = db.trips.find((x) => x.id === p.tripId)!
  const days = p.days.map((_, d) => {
    const items = planItems(p, d, d === 0 ? t.origin : null)
    return {
      dayNumber: d + 1,
      date: new Date(Date.parse(t.startDate) + d * 86400000).toISOString().slice(0, 10),
      placeCount: items.length,
      warningCount: items.reduce((n, i) => n + i.warnings.length, 0),
      items,
    }
  })
  return {
    id: p.id,
    tripId: p.tripId,
    name: p.name,
    source: p.source,
    isConfirmed: t.confirmedPlanId === p.id,
    version: p.version,
    totalMoveMinutes: days.flatMap((d) => d.items).reduce((n, i) => n + (i.move?.minutes ?? 0), 0),
    origin: t.origin,
    days,
  }
}

function findTrip(id: unknown) {
  return db.trips.find((t) => t.id === Number(id))
}
function findPlan(tripId: unknown, planId: unknown) {
  return db.plans.find((p) => p.tripId === Number(tripId) && p.id === Number(planId))
}

export const tripHandlers = [
  http.get('/api/trips/visit-check/pending', ({ request }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const t = db.trips.find((x) => x.visit && x.visit.checked < x.visit.total)
    return HttpResponse.json({ trip: t ? { id: t.id, title: t.title, endDate: t.endDate } : null })
  }),
  http.get('/api/trips/targets', ({ request }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const p = new URL(request.url).searchParams
    // 장소를 담을 때는 축제 기간과, 추천 결과를 저장할 때는 추천 기간과 겹치는지 본다
    const content = p.get('contentId') ? seedOf(Number(p.get('contentId'))) : undefined
    const start = p.get('startDate') ?? content?.start ?? null
    const end = p.get('endDate') ?? content?.end ?? null
    const items = db.trips
      .filter((t) => t.endDate >= MOCK_TODAY)
      .map((t) => {
        const days = Array.from({ length: dayCount(t) }, (_, d) => ({
          dayNumber: d + 1,
          date: new Date(Date.parse(t.startDate) + d * 86400000).toISOString().slice(0, 10),
        }))
        const need = !content && start && end ? dayCount({ startDate: start, endDate: end }) : 0
        return {
          id: t.id,
          title: t.title,
          startDate: t.startDate,
          endDate: t.endDate,
          planCount: plansOf(t.id).length,
          confirmedPlanId: t.confirmedPlanId,
          plans: plansOf(t.id).map((x) => ({
            id: x.id,
            name: x.name,
            isConfirmed: x.id === t.confirmedPlanId,
          })),
          days,
          overlaps: Boolean(start && end && t.startDate <= end && t.endDate >= start),
          dateMatched: t.startDate === start && t.endDate === end,
          selectable: days.length >= need,
        }
      })
    return HttpResponse.json({ items, defaultTripId: items.find((i) => i.dateMatched)?.id ?? null })
  }),
  http.get('/api/trips', ({ request }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const p = new URL(request.url).searchParams
    const filter = p.get('filter') ?? 'all'
    const all = db.trips.map(summary)
    const list = all.filter((t) =>
      filter === 'upcoming'
        ? t.group === 'upcoming'
        : filter === 'past'
          ? t.group === 'past'
          : filter === 'unconfirmed'
            ? !t.confirmedPlan
            : true,
    )
    const pending = db.trips.find((x) => x.visit && x.visit.checked < x.visit.total)
    return HttpResponse.json({
      ...paginate(list, p.get('cursor'), Number(p.get('size') ?? 20)),
      counts: {
        all: all.length,
        upcoming: all.filter((t) => t.group === 'upcoming').length,
        past: all.filter((t) => t.group === 'past').length,
        unconfirmed: all.filter((t) => !t.confirmedPlan).length,
      },
      visitCheckPending: pending
        ? { tripId: pending.id, title: pending.title, endDate: pending.endDate }
        : null,
    })
  }),
  http.post('/api/trips', async ({ request }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const body = (await request.json()) as TripCreateRequest
    const id = nextId()
    const planId = nextId()
    db.trips.push({
      id,
      title: body.title,
      startDate: body.startDate,
      endDate: body.endDate,
      regions: body.regionIds.map((r) => ({ id: r, name: '서울', fullName: '서울' })),
      companion: body.companion,
      childAgeGroup: body.childAgeGroup ?? null,
      origin: body.origin ? { ...body.origin, address: body.origin.address ?? null } : null,
      confirmedPlanId: planId,
      calendar: null,
      sync: 'none',
      version: 1,
    })
    db.plans.push({
      id: planId,
      tripId: id,
      name: '기본 코스',
      source: 'MANUAL',
      version: 1,
      createdAt: `${MOCK_TODAY}T10:00:00`,
      days: Array.from({ length: dayCount(body) }, () => []),
    })
    return HttpResponse.json({ id, planId }, { status: 201 })
  }),
  http.get('/api/trips/:tripId', ({ request, params }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const t = findTrip(params.tripId)
    return t ? HttpResponse.json(detail(t)) : notFound()
  }),
  http.patch('/api/trips/:tripId', async ({ request, params }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const t = findTrip(params.tripId)
    if (!t) return notFound()
    const body = (await request.json()) as TripUpdateRequest
    if (body.title) t.title = body.title
    if (body.startDate) t.startDate = body.startDate
    if (body.endDate) t.endDate = body.endDate
    if (body.companion) t.companion = body.companion
    if (body.clearOrigin) t.origin = null
    else if (body.origin) t.origin = { ...body.origin, address: body.origin.address ?? null }
    t.version += 1
    return HttpResponse.json(detail(t))
  }),
  http.delete('/api/trips/:tripId', ({ request, params }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    db.trips = db.trips.filter((t) => t.id !== Number(params.tripId))
    db.plans = db.plans.filter((p) => p.tripId !== Number(params.tripId))
    return new HttpResponse(null, { status: 204 })
  }),
  http.post('/api/trips/:tripId/copy', ({ request, params }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const t = findTrip(params.tripId)
    if (!t) return notFound()
    const id = nextId()
    const plans = plansOf(t.id).map((p) => ({ ...structuredClone(p), id: nextId(), tripId: id }))
    const confirmed = plansOf(t.id).findIndex((p) => p.id === t.confirmedPlanId)
    db.plans.push(...plans)
    db.trips.push({
      ...structuredClone(t),
      id,
      title: `${t.title} 사본`,
      confirmedPlanId: plans[confirmed]?.id ?? null,
      calendar: null,
      sync: 'none',
    })
    return HttpResponse.json({ id }, { status: 201 })
  }),
  http.put('/api/trips/:tripId/confirmed-plan', async ({ request, params }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const t = findTrip(params.tripId)
    if (!t) return notFound()
    const { planId } = (await request.json()) as { planId: number }
    t.confirmedPlanId = planId
    if (t.calendar) t.sync = 'changed'
    return HttpResponse.json({ confirmedPlanId: planId })
  }),
  http.post('/api/trips/:tripId/plans', async ({ request, params }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const t = findTrip(params.tripId)
    if (!t) return notFound()
    const { name } = (await request.json().catch(() => ({}))) as { name?: string }
    const id = nextId()
    db.plans.push({
      id,
      tripId: t.id,
      name: name ?? '새 일정안',
      source: 'MANUAL',
      version: 1,
      createdAt: `${MOCK_TODAY}T10:00:00`,
      days: Array.from({ length: dayCount(t) }, () => []),
    })
    return HttpResponse.json({ id }, { status: 201 })
  }),
  http.post('/api/trips/:tripId/plans/:planId/copy', ({ request, params }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const p = findPlan(params.tripId, params.planId)
    if (!p) return notFound()
    const id = nextId()
    db.plans.push({
      ...structuredClone(p),
      id,
      name: `${p.name} 사본`,
      source: 'MANUAL',
      version: 1,
    })
    return HttpResponse.json({ id }, { status: 201 })
  }),
  http.get('/api/trips/:tripId/plans/:planId', ({ request, params }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const p = findPlan(params.tripId, params.planId)
    return p ? HttpResponse.json(planDetail(p)) : notFound()
  }),
  http.put('/api/trips/:tripId/plans/:planId', async ({ request, params }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const p = findPlan(params.tripId, params.planId)
    if (!p) return notFound()
    const body = (await request.json()) as PlanSaveRequest
    if (body.version !== p.version) {
      return fail(
        409,
        'SCHEDULE_VERSION_CONFLICT',
        '다른 기기에서 일정이 수정되었습니다. 최신 내용을 불러옵니다.',
      )
    }
    if (body.items.length > 30) {
      return fail(400, 'SCHEDULE_LIMIT_EXCEEDED', '일정에는 장소를 최대 30개까지 넣을 수 있습니다.')
    }
    p.name = body.name
    p.days = p.days.map((_, d) =>
      body.items
        .filter((i) => i.dayNumber === d + 1)
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((i) => ({
          contentId: i.contentId,
          start: i.startTime ?? '10:00',
          stay: i.stayMinutes ?? 60,
          memo: i.memo ?? undefined,
        })),
    )
    p.version += 1
    return HttpResponse.json(planDetail(p))
  }),
  http.patch('/api/trips/:tripId/plans/:planId', async ({ request, params }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const p = findPlan(params.tripId, params.planId)
    if (!p) return notFound()
    const { name } = (await request.json()) as { name: string }
    p.name = name
    return HttpResponse.json({ id: p.id, name })
  }),
  http.delete('/api/trips/:tripId/plans/:planId', ({ request, params }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const p = findPlan(params.tripId, params.planId)
    if (!p) return notFound()
    if (plansOf(p.tripId).length === 1) {
      return fail(409, 'LAST_PLAN_CANNOT_DELETE', '마지막 일정안은 삭제할 수 없습니다.')
    }
    db.plans = db.plans.filter((x) => x.id !== p.id)
    const t = findTrip(p.tripId)!
    if (t.confirmedPlanId === p.id) t.confirmedPlanId = null
    return new HttpResponse(null, { status: 204 })
  }),
  http.post('/api/trips/:tripId/plans/:planId/items', async ({ request, params }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const p = findPlan(params.tripId, params.planId)
    const t = findTrip(params.tripId)
    if (!p || !t) return notFound()
    const body = (await request.json()) as ItemAddRequest
    if (t.endDate < MOCK_TODAY)
      return fail(422, 'SCHEDULE_ALREADY_ENDED', '지난 일정에는 장소를 추가할 수 없습니다.')
    const day = p.days[body.dayNumber - 1]
    if (!day) return fail(400, 'INVALID_INPUT', '여행 기간 안의 날짜를 선택해주세요.')
    if (!body.allowDuplicate && day.some((s) => s.contentId === body.contentId)) {
      return fail(409, 'SCHEDULE_ITEM_DUPLICATE', '이미 같은 날에 추가된 장소입니다.')
    }
    day.push({ contentId: body.contentId, start: '17:00', stay: 60 })
    p.version += 1
    const seed = seedOf(body.contentId)
    const outside = Boolean(
      seed?.start && seed.end && (seed.end < t.startDate || seed.start > t.endDate),
    )
    return HttpResponse.json({
      itemId: nextId(),
      tripTitle: t.title,
      planName: p.name,
      dayNumber: body.dayNumber,
      sortOrder: day.length,
      festivalOutOfRange: outside,
    })
  }),
  http.get('/api/trips/:tripId/visit-check', ({ request, params }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const t = findTrip(params.tripId)
    const p = t && db.plans.find((x) => x.id === t.confirmedPlanId)
    if (!t || !p) return notFound()
    const days = p.days.map((_, d) => ({
      dayNumber: d + 1,
      date: t.startDate,
      items: planItems(p, d, null).map((i) => ({
        itemId: i.itemId,
        contentId: i.contentId,
        name: i.name,
        thumbnailUrl: null,
        visited: null,
        rating: null,
      })),
    }))
    return HttpResponse.json({
      tripId: t.id,
      title: t.title,
      status: 'PENDING',
      checked: t.visit?.checked ?? 0,
      total: t.visit?.total ?? 0,
      days,
    })
  }),
  http.put('/api/trips/:tripId/visit-check', async ({ request, params }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const t = findTrip(params.tripId)
    if (!t) return notFound()
    const body = (await request.json()) as VisitCheckSaveRequest
    const p = db.plans.find((x) => x.id === t.confirmedPlanId)
    const total = p ? p.days.reduce((n, d) => n + d.length, 0) : body.items.length
    const checked = body.items.filter((i) => i.visited).length
    t.visit = { checked: total, total }
    return HttpResponse.json({
      status: body.items.length >= total ? 'DONE' : 'PENDING',
      checked,
      total,
    })
  }),
  http.post(
    '/api/trips/:tripId/visit-check/dismiss',
    ({ request }) =>
      requireAuth(request) ?? HttpResponse.json({ status: 'PENDING', nextShowAt: '2026-10-22' }),
  ),
]
