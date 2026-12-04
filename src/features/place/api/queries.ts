import { useQuery } from '@tanstack/react-query'
import { placeApi } from './requests'

export const placeKeys = {
  detail: (id: number) => ['contents', 'detail', id] as const,
  nearbyPicks: (id: number) => ['contents', 'nearby-picks', id] as const,
}

/** 상세 (FUNC-002-04 · CONTENT_DETAIL) */
export function usePlaceDetail(id: number) {
  return useQuery({ queryKey: placeKeys.detail(id), queryFn: () => placeApi.detail(id) })
}

/** 함께 가기 좋은 곳 (FUNC-002-09) */
export function useNearbyPicks(id: number) {
  return useQuery({ queryKey: placeKeys.nearbyPicks(id), queryFn: () => placeApi.nearbyPicks(id) })
}
