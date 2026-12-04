import { api } from '@/shared/api'
import type * as T from './types'

/** FUNC-002-04, 09 상세 · 003-04 주변 API */
export const placeApi = {
  detail: (id: number) => api.get<T.ContentDetailResponse>(`/api/contents/${id}`),
  nearbyPicks: (id: number) => api.get<T.NearbyPicksResponse>(`/api/contents/${id}/nearby-picks`),
  nearby: (params: {
    type: T.NearbyType
    lat: number
    lng: number
    radius?: number
    size?: number
  }) => api.get<T.ContentNearbyResponse>('/api/contents/nearby', { params }),
}
