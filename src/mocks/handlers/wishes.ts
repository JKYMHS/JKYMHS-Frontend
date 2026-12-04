import { http, HttpResponse } from 'msw'
import { contentSeeds, toItem } from '../db/contents'
import { db, seedOf } from '../db/state'
import { notFound, paginate, requireAuth } from './utils'

export const wishHandlers = [
  http.get('/api/wishes', ({ request }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const p = new URL(request.url).searchParams
    const tab = p.get('tab') === 'place' ? 'place' : 'festival'
    const all = contentSeeds
      .filter((s) => db.likedIds.has(s.id))
      .map((s) => ({ ...toItem(s, true), wishedAt: '2026-10-10T10:00:00', deleted: false }))
    const festivals = all.filter((i) => i.kind === 'festival')
    const places = all.filter((i) => i.kind === 'attraction')
    const list = (tab === 'festival' ? festivals : places)
      .filter((i) => p.get('hideEnded') !== 'true' || i.status !== 'ENDED')
      .filter((i) => p.get('hideClosedToday') !== 'true' || i.openStatus !== 'closed')
    return HttpResponse.json({
      ...paginate(list, p.get('cursor'), Number(p.get('size') ?? 20)),
      counts: { festival: festivals.length, place: places.length },
    })
  }),
  http.post('/api/wishes/:id', ({ request, params }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const id = Number(params.id)
    if (!seedOf(id)) return notFound()
    db.likedIds.add(id)
    return HttpResponse.json({ contentId: id, liked: true, wishCount: 1201 })
  }),
  http.delete('/api/wishes/:id', ({ request, params }) => {
    const denied = requireAuth(request)
    if (denied) return denied
    const id = Number(params.id)
    db.likedIds.delete(id)
    return HttpResponse.json({ contentId: id, liked: false, wishCount: 1200 })
  }),
]
