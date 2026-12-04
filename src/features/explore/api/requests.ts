import { api } from '@/shared/api'
import type * as T from './types'

/** FUNC-002 탐색·검색·찜·비교 API (TRD 7장) */
export const contentApi = {
  list: (params: T.ContentListParams) =>
    api.get<T.ContentListResponse>('/api/contents', { params }),
  autocomplete: (params: { q: string; regionId?: number; tab?: T.CategoryTab }) =>
    api.get<T.ContentAutocompleteResponse>('/api/contents/autocomplete', { params }),
  /** 비교 담기: 브라우저에 저장한 id로 최신 정보를 받는다 (최대 50개) */
  lookup: (ids: number[]) =>
    api.get<T.ContentLookupResponse>('/api/contents/lookup', { params: { ids } }),
  regions: () => api.get<T.RegionListResponse>('/api/regions'),
  categories: (tab?: T.CategoryTab) =>
    api.get<T.CategoryListResponse>('/api/categories', { params: { tab } }),
}

export const wishApi = {
  list: (params: T.WishListParams) => api.get<T.WishListResponse>('/api/wishes', { params }),
  add: (contentId: number) => api.post<T.WishToggleResponse>(`/api/wishes/${contentId}`),
  remove: (contentId: number) => api.delete<T.WishToggleResponse>(`/api/wishes/${contentId}`),
}
