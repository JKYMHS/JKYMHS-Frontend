import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

const MAX = 10

/** 최근 검색어 10개 (PRD 002-07, TRD 8장). 기기(localStorage)에만 남긴다 */
type RecentSearchState = {
  words: string[]
  add: (word: string) => void
  remove: (word: string) => void
}

export const useRecentSearchStore = create<RecentSearchState>()(
  persist(
    (set) => ({
      words: [],
      add: (word) =>
        set((s) => ({ words: [word, ...s.words.filter((w) => w !== word)].slice(0, MAX) })),
      remove: (word) => set((s) => ({ words: s.words.filter((w) => w !== word) })),
    }),
    { name: 'edgl:recent-search', storage: createJSONStorage(() => localStorage) },
  ),
)
