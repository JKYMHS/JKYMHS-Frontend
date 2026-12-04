import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

/**
 * 비교 담기 목록 (PRD 002-08, TRD 8장). 탐색·찜이 함께 쓰고 브라우저(localStorage)에 남긴다.
 * 개수 제한 없음. 콘텐츠 id만 저장하고 내용은 조회할 때 서버에서 받는다.
 */
type CompareState = {
  ids: number[]
  toggle: (id: number) => void
  remove: (id: number) => void
  /** 삭제된 콘텐츠(lookup의 missingIds)를 뺀다 */
  prune: (missing: number[]) => void
  clear: () => void
}

export const useCompareStore = create<CompareState>()(
  persist(
    (set) => ({
      ids: [],
      toggle: (id) =>
        set((s) => ({ ids: s.ids.includes(id) ? s.ids.filter((v) => v !== id) : [...s.ids, id] })),
      remove: (id) => set((s) => ({ ids: s.ids.filter((v) => v !== id) })),
      prune: (missing) => set((s) => ({ ids: s.ids.filter((v) => !missing.includes(v)) })),
      clear: () => set({ ids: [] }),
    }),
    { name: 'edgl:compare', storage: createJSONStorage(() => localStorage) },
  ),
)
