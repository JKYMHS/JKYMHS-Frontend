import { useState } from 'react'
import { useCompareStore } from '@/features/compare'
import { useLikeToggle } from '../api/queries'
import type { ContentItem } from './types'

/**
 * 표·지도에서 공유하는 선택 상태 (PRD 6.1 표 + 지도)
 * - 선택한 행, 마우스 올린 행: 화면 안
 * - 비교 목록: 브라우저 저장 (useCompareStore)
 * - 찜: 서버 (useLikeToggle, 낙관적 업데이트)
 */
export function useContentSelection({
  items,
  selectedId: initialSelected,
}: {
  items: ContentItem[]
  selectedId?: number
}) {
  const [selectedId, setSelectedId] = useState(initialSelected)
  const [hoverId, setHoverId] = useState<number>()
  const compareIds = useCompareStore((s) => s.ids)
  const toggleCompare = useCompareStore((s) => s.toggle)
  const removeCompare = useCompareStore((s) => s.remove)
  const like = useLikeToggle()

  return {
    selectedId,
    hoverId,
    compareIds,
    likedIds: items.filter(like.isLiked).map((item) => item.id),
    select: setSelectedId,
    hover: setHoverId,
    toggleCompare,
    removeCompare,
    toggleLike: (id: number) => {
      const item = items.find((i) => i.id === id)
      if (item) like.toggle(item)
    },
    likeError: like.error,
    clearLikeError: like.clearError,
  }
}

export type ContentSelection = ReturnType<typeof useContentSelection>
