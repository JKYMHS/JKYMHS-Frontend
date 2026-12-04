import { api } from '@/shared/api'
import type * as T from './types'

/** FUNC-004 여행·일정안 · 003-09 방문 확인 API (TRD 7장) */
export const tripApi = {
  list: (params: { filter?: T.TripFilter; cursor?: string; size?: number }) =>
    api.get<T.TripListResponse>('/api/trips', { params }),
  create: (body: T.TripCreateRequest) => api.post<T.TripCreateResponse>('/api/trips', body),
  /** 장소·추천 결과를 담을 수 있는 여행 (004-06, 004-07) */
  targets: (params: { contentId?: number; startDate?: string; endDate?: string }) =>
    api.get<T.TripTargetsResponse>('/api/trips/targets', { params }),
  detail: (tripId: number) => api.get<T.TripDetailResponse>(`/api/trips/${tripId}`),
  update: (tripId: number, body: T.TripUpdateRequest) =>
    api.patch<T.TripDetailResponse>(`/api/trips/${tripId}`, body),
  remove: (tripId: number) => api.delete<void>(`/api/trips/${tripId}`),
  copy: (tripId: number) => api.post<{ id: number }>(`/api/trips/${tripId}/copy`),
  confirmPlan: (tripId: number, planId: number) =>
    api.put<{ confirmedPlanId: number }>(`/api/trips/${tripId}/confirmed-plan`, { planId }),
}

export const planApi = {
  create: (tripId: number, name?: string) =>
    api.post<{ id: number }>(`/api/trips/${tripId}/plans`, { name }),
  copy: (tripId: number, planId: number) =>
    api.post<{ id: number }>(`/api/trips/${tripId}/plans/${planId}/copy`),
  detail: (tripId: number, planId: number) =>
    api.get<T.PlanDetailResponse>(`/api/trips/${tripId}/plans/${planId}`),
  save: (tripId: number, planId: number, body: T.PlanSaveRequest) =>
    api.put<T.PlanDetailResponse>(`/api/trips/${tripId}/plans/${planId}`, body),
  rename: (tripId: number, planId: number, name: string) =>
    api.patch<{ id: number; name: string }>(`/api/trips/${tripId}/plans/${planId}`, { name }),
  remove: (tripId: number, planId: number) =>
    api.delete<void>(`/api/trips/${tripId}/plans/${planId}`),
  addItem: (tripId: number, planId: number, body: T.ItemAddRequest) =>
    api.post<T.ItemAddResponse>(`/api/trips/${tripId}/plans/${planId}/items`, body),
}

export const visitCheckApi = {
  pending: () =>
    api.get<{ trip: { id: number; title: string; endDate: string } | null }>(
      '/api/trips/visit-check/pending',
    ),
  get: (tripId: number) => api.get<T.VisitCheckResponse>(`/api/trips/${tripId}/visit-check`),
  save: (tripId: number, body: T.VisitCheckSaveRequest) =>
    api.put<{ status: T.VisitCheckStatus; checked: number; total: number }>(
      `/api/trips/${tripId}/visit-check`,
      body,
    ),
  dismiss: (tripId: number) =>
    api.post<{ status: T.VisitCheckStatus; nextShowAt: string | null }>(
      `/api/trips/${tripId}/visit-check/dismiss`,
    ),
}
