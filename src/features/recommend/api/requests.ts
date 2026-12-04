import { api } from '@/shared/api'
import type * as T from './types'

/** FUNC-003 AI 추천 API (TRD 6·7장) */
export const recommendApi = {
  quota: () => api.get<T.QuotaResponse>('/api/recommendations/quota'),
  create: (body: T.RecommendationCreateRequest) =>
    api.post<T.RecommendationAcceptedResponse>('/api/recommendations', body),
  status: (requestId: number) =>
    api.get<T.RecommendationStatusResponse>(`/api/recommendations/${requestId}`),
  retry: (requestId: number, excludeContentIds: number[] = []) =>
    api.post<T.RecommendationAcceptedResponse>(`/api/recommendations/${requestId}/retry`, {
      excludeContentIds,
    }),
  save: (requestId: number, body: T.RecommendationSaveRequest) =>
    api.post<T.RecommendationSaveResponse>(`/api/recommendations/${requestId}/save`, body),
  searchPlaces: (q: string) =>
    api.get<T.PlaceSearchResponse>('/api/places/search', { params: { q } }),
  reverseGeocode: (lat: number, lng: number) =>
    api.get<T.ReverseGeocodeResponse>('/api/places/reverse-geocode', { params: { lat, lng } }),
  calculateRoutes: (body: T.RouteCalculateRequest) =>
    api.post<{ routes: T.RouteResponse[] }>('/api/routes', body),
}
