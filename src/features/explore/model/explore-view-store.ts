import { create } from 'zustand'
import type { MapView } from '@/shared/map'

/**
 * 탐색 지도에서 마지막으로 보던 화면과 고른 곳. 자세히 보고 돌아오면 그대로 이어 본다.
 * 조건(탭·칩·정렬·검색어·지역·범위)마다 따로 기억하고, 새로고침하면 잊는다(메모리)
 */
export type ExploreView = { map?: MapView; selectedId?: number }

type State = {
  views: Record<string, ExploreView>
  save: (key: string, patch: ExploreView) => void
}

export const useExploreViewStore = create<State>()((set) => ({
  views: {},
  save: (key, patch) =>
    set((s) => ({ views: { ...s.views, [key]: { ...s.views[key], ...patch } } })),
}))

/** 지금 저장된 화면. 구독하지 않는다 (처음 그릴 때 한 번만 읽는다) */
export const readExploreView = (key: string): ExploreView | undefined =>
  useExploreViewStore.getState().views[key]
