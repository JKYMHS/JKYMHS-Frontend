import type { OnboardingStatus } from '@/features/auth/api/types'
import { api } from '@/shared/api'
import type * as T from './types'

/** FUNC-001-13, 14 취향 API */
export const preferenceApi = {
  travelStyles: () => api.get<T.TravelStyleListResponse>('/api/travel-styles'),
  get: () => api.get<T.PreferenceResponse>('/api/members/me/preferences'),
  save: (body: T.PreferenceSaveRequest) =>
    api.put<T.PreferenceResponse>('/api/members/me/preferences', body),
  skip: () => api.post<{ onboardingStatus: OnboardingStatus }>('/api/members/me/onboarding/skip'),
}
