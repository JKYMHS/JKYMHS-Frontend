import { http, HttpResponse } from 'msw'
import type {
  ContentChip,
  ContentItemResponse,
  FestivalStatusCode,
} from '@/features/explore/api/types'
import { contentSeeds, toDetail, toItem } from '../db/contents'
import { db, distanceMeters, seedOf } from '../db/state'
import { REGIONS } from './regions'
import { notFound, paginate } from './utils'

const isFestival = (item: ContentItemResponse) => item.kind === 'festival'
const isPlace = (item: ContentItemResponse) => item.kind === 'attraction'

function allItems() {
  return contentSeeds.map((s) => toItem(s, db.likedIds.has(s.id)))
}

/** 시·도면 그 아래 구까지, 구면 그 구만 */
function inRegion(item: ContentItemResponse, regionId: number) {
  const sido = REGIONS.find((r) => r.id === regionId)
  if (sido) return item.regionName === sido.name
  const district = REGIONS.flatMap((r) => r.children).find((d) => d.id === regionId)
  return district ? item.districtName === district.name : true
}

const CHIP_CATEGORIES: Partial<Record<ContentChip, string[]>> = {
  palace_village: ['고궁', '마을'],
  museum_exhibit: ['박물관', '미술관'],
  view_park: ['전망', '공원'],
  with_kids: ['박물관', '공원', '미술관'],
}

function matchesChip(item: ContentItemResponse, chip: ContentChip | null) {
  if (!chip || chip === 'all') return true
  if (chip === 'ongoing') return item.status === 'ONGOING'
  if (chip === 'weekend') return item.startDate! <= '2026-10-25' && item.endDate! >= '2026-10-24'
  if (chip === 'popular800') return item.popularity >= 800
  if (chip === 'open_now') return item.openStatus === 'open' || item.openStatus === 'soon'
  if (chip === 'night') return (item.closeTime ?? '00:00') >= '20:00' || isFestival(item)
  return CHIP_CATEGORIES[chip]?.includes(item.category ?? '') ?? true
}

function inBbox(item: ContentItemResponse, bbox: string | null) {
  if (!bbox) return true
  const [swLat, swLng, neLat, neLng] = bbox.split(',').map(Number)
  return item.lat >= swLat && item.lat <= neLat && item.lng >= swLng && item.lng <= neLng
}

export const contentHandlers = [
  http.get('/api/contents/autocomplete', ({ request }) => {
    const q = new URL(request.url).searchParams.get('q')?.trim() ?? ''
    const hit = allItems().filter((i) => q.length >= 2 && i.name.includes(q))
    return HttpResponse.json({
      places: hit
        .filter(isPlace)
        .slice(0, 5)
        .map((i) => ({
          id: i.id,
          name: i.name,
          regionName: i.regionName,
          districtName: i.districtName,
          category: i.category,
          thumbnailUrl: null,
          openStatus: i.openStatus,
          closeTime: i.closeTime,
        })),
      festivals: hit
        .filter(isFestival)
        .slice(0, 5)
        .map((i) => ({
          id: i.id,
          name: i.name,
          regionName: i.regionName,
          districtName: i.districtName,
          thumbnailUrl: null,
          startDate: i.startDate,
          endDate: i.endDate,
          status: i.status,
        })),
      regions: REGIONS.flatMap((r) => [
        { regionId: r.id, name: r.name, parentName: null },
        ...r.children.map((c) => ({ regionId: c.id, name: c.name, parentName: r.name })),
      ]).filter((r) => q.length >= 2 && r.name.includes(q)),
    })
  }),
  http.get('/api/contents/nearby', ({ request }) => {
    const params = new URL(request.url).searchParams
    const type = params.get('type') === 'LODGING' ? 'lodging' : 'restaurant'
    const center = { lat: Number(params.get('lat')), lng: Number(params.get('lng')) }
    const radius = Number(params.get('radius') ?? (type === 'lodging' ? 3000 : 1000))
    const items = contentSeeds
      .filter((s) => s.kind === type)
      .map((s) => ({
        id: s.id,
        kind: s.kind,
        name: s.name,
        address: s.address,
        category: s.category,
        thumbnailUrl: null,
        lat: s.lat,
        lng: s.lng,
        distanceMeters: distanceMeters(center, s),
      }))
      .filter((i) => i.distanceMeters <= radius)
      .sort((a, b) => a.distanceMeters - b.distanceMeters)
    return HttpResponse.json({
      items: items.slice(0, 5),
      totalCount: items.length,
      radiusMeters: radius,
    })
  }),
  http.get('/api/contents/lookup', ({ request }) => {
    const ids = new URL(request.url).searchParams.getAll('ids').map(Number)
    const items = ids.flatMap((id) => {
      const seed = seedOf(id)
      return seed ? [toItem(seed, db.likedIds.has(id))] : []
    })
    return HttpResponse.json({ items, missingIds: ids.filter((id) => !seedOf(id)) })
  }),
  http.get('/api/contents/:id/nearby-picks', ({ params }) => {
    const seed = seedOf(Number(params.id))
    if (!seed) return notFound()
    const items = contentSeeds
      .filter((s) => s.id !== seed.id && (s.kind === 'attraction' || s.kind === 'festival'))
      .map((s) => ({ s, d: distanceMeters(seed, s) }))
      .filter(({ d }) => d <= 1000)
      .sort((a, b) => a.d - b.d)
      .slice(0, 4)
      .map(({ s, d }) => ({
        id: s.id,
        kind: s.kind,
        name: s.name,
        category: s.category,
        thumbnailUrl: null,
        lat: s.lat,
        lng: s.lng,
        distanceMeters: d,
        walkMinutes: Math.max(1, Math.round(d / 67)),
      }))
    return HttpResponse.json({ items })
  }),
  http.get('/api/contents/:id', ({ params }) => {
    const seed = seedOf(Number(params.id))
    if (!seed) return notFound()
    const liked = db.likedIds.has(seed.id)
    return HttpResponse.json(toDetail(seed, liked, 1200 + seed.popularity))
  }),
  http.get('/api/contents', ({ request }) => {
    const p = new URL(request.url).searchParams
    const tab = p.get('tab') === 'place' ? 'place' : 'festival'
    const q = p.get('q')?.trim()
    const regionId = p.get('regionId')
    const statuses = p.getAll('status') as FestivalStatusCode[]
    const sort = p.get('sort') ?? (tab === 'festival' ? 'latest' : 'popular')
    const chip = p.get('chip') as ContentChip | null
    const filtered = (items: ContentItemResponse[]) =>
      items
        .filter((i) => !q || i.name.includes(q) || (i.districtName ?? '').includes(q))
        .filter((i) => !regionId || inRegion(i, Number(regionId)))
        .filter((i) => matchesChip(i, chip))
        .filter((i) => inBbox(i, p.get('bbox')))
    const all = filtered(allItems())
    const festivals = all
      .filter(isFestival)
      .filter((i) => (statuses.length ? statuses.includes(i.status!) : i.status !== 'ENDED'))
    const places = all.filter(isPlace)
    const list = tab === 'festival' ? festivals : places
    const sorted = [...list].sort((a, b) => {
      if (sort === 'popular') return b.popularity - a.popularity
      if (sort === 'name') return a.name.localeCompare(b.name, 'ko')
      return (a.startDate ?? '').localeCompare(b.startDate ?? '')
    })
    const size = Number(p.get('size') ?? 20)
    return HttpResponse.json({
      ...paginate(sorted, p.get('cursor'), size),
      counts: { festival: festivals.length, place: places.length },
      asOf: '2026-10-19',
    })
  }),
]
