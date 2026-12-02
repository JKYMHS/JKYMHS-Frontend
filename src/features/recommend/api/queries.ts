import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { contentApi, useWishList, type ContentItemResponse } from '@/features/explore'
import { preferenceApi } from '@/features/onboarding'
import { pollInterval } from '@/shared/api'
import { formatPeriod } from '@/shared/lib/date'
import { useDebouncedValue } from '@/shared/lib/use-debounced-value'
import type { MustVisitPlace } from '../model/types'
import { recommendApi } from './requests'

export const recommendKeys = {
  quota: ['recommend', 'quota'] as const,
  status: (id: number) => ['recommend', 'status', id] as const,
  places: (q: string) => ['recommend', 'places', q] as const,
}

/** 남은 하루 추천 횟수 (RECOMMEND_QUOTA) */
export function useQuota() {
  return useQuery({ queryKey: recommendKeys.quota, queryFn: recommendApi.quota })
}

/** 온보딩 취향: 페이스·선호 시간대 (MEMBER_PREFERENCE_QUERY) */
export function usePreferences() {
  return useQuery({ queryKey: ['preferences'], queryFn: preferenceApi.get })
}

/** 출발지 검색 (PLACE_SEARCH, 카카오 로컬을 서버가 대신 부른다) */
export function usePlaceSearch(query: string) {
  const q = useDebouncedValue(query.trim(), 300)
  return useQuery({
    queryKey: recommendKeys.places(q),
    queryFn: () => recommendApi.searchPlaces(q),
    enabled: q.length >= 2,
    placeholderData: keepPreviousData,
  })
}

/** 여행 기간에 열리지 않는 축제 안내 (PRD 003-01) */
function periodWarning(c: ContentItemResponse, start?: string, end?: string) {
  if (c.kind !== 'festival' || !c.startDate || !c.endDate || !start || !end) return undefined
  if (c.endDate < start || c.startDate > end) {
    return `여행 기간에 열리지 않아요 (${formatPeriod(c.startDate, c.endDate)})`
  }
  return undefined
}

function toPlace(c: ContentItemResponse, start?: string, end?: string): MustVisitPlace {
  return {
    id: c.id,
    name: c.name,
    meta: [
      [c.regionName, c.districtName].filter(Boolean).join(' '),
      c.kind === 'festival' ? '축제' : c.category,
    ]
      .filter(Boolean)
      .join(' · '),
    period: c.startDate && c.endDate ? formatPeriod(c.startDate, c.endDate) : '상시',
    warning: periodWarning(c, start, end),
  }
}

/**
 * 꼭 포함할 장소 5단계 (FUNC-003-01)
 * - 담은 곳: lookup으로 최신 정보
 * - 찜한 곳에서 고르기: 찜 목록
 * - 장소 이름으로 추가: 탐색 목록 검색
 */
export function useMustVisit(
  selectedIds: number[],
  query: string,
  period: { start?: string; end?: string },
) {
  const q = useDebouncedValue(query.trim(), 300)
  const festivals = useWishList({ tab: 'festival' })
  const places = useWishList({ tab: 'place' })
  const picked = useQuery({
    queryKey: ['contents', 'lookup', selectedIds],
    queryFn: () => contentApi.lookup(selectedIds),
    enabled: selectedIds.length > 0,
    placeholderData: keepPreviousData,
  })
  const search = useQuery({
    queryKey: ['recommend', 'must-visit-search', q],
    enabled: q.length >= 1,
    queryFn: async () => {
      const [f, p] = await Promise.all([
        contentApi.list({ tab: 'festival', q, size: 10 }),
        contentApi.list({ tab: 'place', q, size: 10 }),
      ])
      return [...f.items, ...p.items]
    },
  })
  const liked = [...festivals.items, ...places.items].map((item) => item.id)
  const likedDtos = [...(festivals.data?.pages ?? []), ...(places.data?.pages ?? [])].flatMap(
    (p) => p.items,
  )
  const byId = new Map(picked.data?.items.map((c) => [c.id, c]))
  return {
    picked: selectedIds.flatMap((id) => {
      const c = byId.get(id)
      return c ? [toPlace(c, period.start, period.end)] : []
    }),
    candidates: likedDtos
      .filter((c) => liked.includes(c.id))
      .map((c) => toPlace(c, period.start, period.end)),
    searchResults: (search.data ?? []).map((c) => toPlace(c, period.start, period.end)),
    searching: q.length > 0,
    /** 지워진 콘텐츠 (lookup missingIds) */
    missingIds: picked.data?.missingIds ?? [],
  }
}

/** 추천 결과 polling (TRD 6.2): PENDING이면 pollAfterMs 뒤에 다시 조회, 끝나면 멈춘다 */
export function useRecommendation(requestId: number) {
  return useQuery({
    queryKey: recommendKeys.status(requestId),
    queryFn: () => recommendApi.status(requestId),
    refetchInterval: (query) => {
      const data = query.state.data
      return data?.status === 'PENDING' ? pollInterval(data) : false
    },
    staleTime: 0,
  })
}
