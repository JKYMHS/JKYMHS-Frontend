import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { RecommendDraft } from './types'

export const emptyDraft = (): RecommendDraft => ({
  districtIds: [],
  startTime: '10:00',
  indoor: false,
  mustVisitIds: [],
  allowOverPace: false,
})

type DraftState = {
  draft: RecommendDraft
  update: (patch: Partial<RecommendDraft>) => void
  reset: (draft?: Partial<RecommendDraft>) => void
}

/**
 * 추천 요청 입력값 (TRD 8장). 단계 이동·새로고침에도 남도록 sessionStorage에 둔다.
 * 현재 위치로 고른 출발지 좌표는 저장하지 않는다 (PRD 003-01)
 */
export const useRecommendDraftStore = create<DraftState>()(
  persist(
    (set) => ({
      draft: emptyDraft(),
      update: (patch) => set((s) => ({ draft: { ...s.draft, ...patch } })),
      reset: (draft) => set({ draft: { ...emptyDraft(), ...draft } }),
    }),
    {
      name: 'edgl:recommend-draft',
      storage: createJSONStorage(() => sessionStorage),
      partialize: (s) => ({
        draft: { ...s.draft, origin: s.draft.origin?.current ? undefined : s.draft.origin },
      }),
    },
  ),
)
