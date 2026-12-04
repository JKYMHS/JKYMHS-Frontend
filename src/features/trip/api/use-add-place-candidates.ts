import { useQuery } from '@tanstack/react-query'
import { contentApi, regionLabel, useWishList, type ContentItemResponse } from '@/features/explore'
import { placeApi } from '@/features/place'
import { useDebouncedValue } from '@/shared/lib/use-debounced-value'
import type { LatLng } from '@/shared/map'
import type { AddPlaceCandidate, AddPlaceSource } from '../model/types'

/** 기본 체류 시간: 축제 2시간, 식당 1시간, 그 외 1시간 30분 */
function stayOf(kind: ContentItemResponse['kind']) {
  return kind === 'festival' ? 120 : kind === 'restaurant' ? 60 : 90
}

function fromContent(c: {
  id: number
  kind: ContentItemResponse['kind']
  name: string
  category: string | null
  lat: number
  lng: number
  regionName?: string | null
  districtName?: string | null
}): AddPlaceCandidate {
  const region =
    c.regionName !== undefined
      ? regionLabel({ regionName: c.regionName, districtName: c.districtName ?? null })
      : ''
  return {
    id: c.id,
    name: c.name,
    meta: [region, c.category].filter(Boolean).join(' · '),
    stay: stayOf(c.kind),
    position: { lat: c.lat, lng: c.lng },
  }
}

/**
 * 일정 편집 "장소 추가" 후보 (FUNC-004-02)
 * 찜한 곳(WISH_LIST) · 검색(CONTENT_LIST q) · 식사·숙소 추천(CONTENT_NEARBY, 그날 마지막 장소 근처)
 */
export function useAddPlaceCandidates(source: AddPlaceSource, query: string, near?: LatLng) {
  const festivals = useWishList({ tab: 'festival' })
  const places = useWishList({ tab: 'place' })
  const q = useDebouncedValue(query.trim(), 300)
  const search = useQuery({
    queryKey: ['add-place', 'search', q],
    enabled: source === 'search' && q.length >= 1,
    queryFn: async () => {
      const [f, p] = await Promise.all([
        contentApi.list({ tab: 'festival', q, size: 10 }),
        contentApi.list({ tab: 'place', q, size: 10 }),
      ])
      return [...p.items, ...f.items].map(fromContent)
    },
  })
  const nearby = useQuery({
    queryKey: ['add-place', 'nearby', near?.lat, near?.lng],
    enabled: source === 'nearby' && near !== undefined,
    queryFn: async () => {
      const [r, l] = await Promise.all([
        placeApi.nearby({ type: 'RESTAURANT', lat: near!.lat, lng: near!.lng }),
        placeApi.nearby({ type: 'LODGING', lat: near!.lat, lng: near!.lng }),
      ])
      return [...r.items, ...l.items].map(fromContent)
    },
  })

  if (source === 'search') return q ? (search.data ?? []) : []
  if (source === 'nearby') return nearby.data ?? []
  return [...festivals.items, ...places.items].map((item) => ({
    id: item.id,
    name: item.name,
    meta: [item.region, item.kind === 'attraction' ? item.category : '축제'].join(' · '),
    stay: stayOf(item.kind),
    position: item.position,
  }))
}
