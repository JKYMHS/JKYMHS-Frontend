import { http, HttpResponse } from 'msw'
import { db, nextId, planItems } from '../db/state'
import { notFound, requireAuth } from './utils'

const CALENDARS = [
  { id: 'primary', name: '김민지', primary: true, writable: true },
  { id: 'cal-trip', name: '여행', primary: false, writable: true },
  { id: 'cal-holiday', name: '대한민국의 휴일', primary: false, writable: false },
]
const POLL_MS = 1000

export const calendarHandlers = [
  http.get(
    '/api/calendar',
    ({ request }) =>
      requireAuth(request) ??
      HttpResponse.json({
        linked: db.calendar.linked,
        status: db.calendar.linked ? 'ACTIVE' : null,
        googleEmail: db.calendar.linked ? db.calendar.googleEmail : null,
        linkedAt: db.calendar.linked ? '2026-10-01T10:00:00' : null,
        defaultCalendarId: db.calendar.linked ? db.calendar.defaultCalendarId : null,
        uploadedEventCount: 12,
        trips: db.trips
          .filter((t) => t.calendar)
          .map((t) => ({ tripId: t.id, title: t.title, sync: t.sync })),
      }),
  ),
  http.post('/api/calendar', ({ request }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    db.calendar.linked = true
    return HttpResponse.json({
      linked: true,
      googleEmail: db.calendar.googleEmail,
      defaultCalendarId: db.calendar.defaultCalendarId,
    })
  }),
  http.delete('/api/calendar', ({ request }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const deleteEvents = new URL(request.url).searchParams.get('deleteEvents') === 'true'
    db.calendar.linked = false
    return HttpResponse.json({ jobId: deleteEvents ? nextId() : null }, { status: 202 })
  }),
  http.get(
    '/api/calendar/calendars',
    ({ request }) => requireAuth(request) ?? HttpResponse.json({ calendars: CALENDARS }),
  ),
  http.put('/api/calendar/default', async ({ request }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const { calendarId } = (await request.json()) as { calendarId: string }
    db.calendar.defaultCalendarId = calendarId
    return HttpResponse.json({ defaultCalendarId: calendarId })
  }),
  http.get('/api/trips/:tripId/calendar-preview', ({ request, params }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const t = db.trips.find((x) => x.id === Number(params.tripId))
    const p = t && db.plans.find((x) => x.id === t.confirmedPlanId)
    if (!t || !p) return notFound()
    return HttpResponse.json({
      tripId: t.id,
      planId: p.id,
      planName: p.name,
      calendarId: t.calendar?.calendarId ?? db.calendar.defaultCalendarId,
      days: p.days.map((_, d) => ({
        dayNumber: d + 1,
        date: new Date(Date.parse(t.startDate) + d * 86400000).toISOString().slice(0, 10),
        items: planItems(p, d, null).map((i, k) => ({
          itemId: i.itemId,
          name: i.name,
          startTime: i.startTime,
          endTime: i.endTime,
          durationMinutes: i.stayMinutes,
          allDay: false,
          state: k === 0 ? 'changed' : t.calendar ? 'synced' : 'new',
        })),
      })),
    })
  }),
  http.post('/api/trips/:tripId/calendar-uploads', async ({ request, params }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const body = (await request.json().catch(() => ({}))) as { itemIds?: number[] }
    const jobId = nextId()
    const total = body.itemIds?.length ?? 5
    db.calendarJobs.set(jobId, { tripIds: [Number(params.tripId)], polls: 0, total })
    return HttpResponse.json({ jobId, itemCount: total, pollAfterMs: POLL_MS }, { status: 202 })
  }),
  http.post('/api/calendar/jobs', async ({ request }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const body = (await request.json()) as { tripIds: number[] }
    const jobId = nextId()
    const trips = body.tripIds.map((id) => {
      const t = db.trips.find((x) => x.id === id)
      const plan = db.plans.find((p) => p.id === t?.confirmedPlanId)
      const itemCount = plan ? plan.days.reduce((n, d) => n + d.length, 0) : 0
      return { tripId: id, itemCount, skipped: plan ? null : 'NOT_CONFIRMED' }
    })
    db.calendarJobs.set(jobId, {
      tripIds: body.tripIds,
      polls: 0,
      total: trips.reduce((n, t) => n + t.itemCount, 0),
    })
    return HttpResponse.json({ jobId, trips }, { status: 202 })
  }),
  http.get('/api/calendar/jobs/:jobId', ({ request, params }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const job = db.calendarJobs.get(Number(params.jobId))
    if (!job) return notFound()
    job.polls += 1
    const done = job.polls >= 2
    return HttpResponse.json({
      jobId: Number(params.jobId),
      type: 'UPLOAD',
      status: done ? 'DONE' : 'RUNNING',
      total: job.total,
      succeeded: done ? job.total : Math.floor(job.total / 2),
      failed: 0,
      failedItems: [],
      trips: job.tripIds.map((id) => ({
        tripId: id,
        title: db.trips.find((t) => t.id === id)?.title ?? '',
        succeeded: done ? job.total : 0,
        total: job.total,
      })),
      retryable: false,
      ...(done ? {} : { pollAfterMs: POLL_MS }),
    })
  }),
  http.post(
    '/api/calendar/jobs/:jobId/retry-failed',
    ({ request }) =>
      requireAuth(request) ?? HttpResponse.json({ jobId: nextId() }, { status: 202 }),
  ),
]
