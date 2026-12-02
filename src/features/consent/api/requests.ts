import { api } from '@/shared/api'
import type * as T from './types'

/** FUNC-001-15 동의 설정 API */
export const consentApi = {
  list: () => api.get<T.ConsentListResponse>('/api/members/me/consents'),
  update: (body: T.ConsentUpdateRequest) =>
    api.put<T.ConsentListResponse>('/api/members/me/consents', body),
}
