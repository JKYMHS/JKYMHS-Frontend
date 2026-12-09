import { useState } from 'react'
import { useCompareStore } from '@/features/compare'
import { useLikeToggle } from '../api/queries'
import type { ContentItem } from './types'

/**
 * 표·지도에서 공유하는 선택 상태 (PRD 6.1 표 + 지도)
 * - 선택한 행, 마우스 올린 행: 화면 안. 목록에서 고르면 지도도 그 곳으로 확대 (zoomRequest)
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
  // 목록에서 고를 때마다 늘려 지도가 그 곳으로 확대하게 한다
  const [zoomRequest, setZoomRequest] = useState(0)
  const compareIds = useCompareStore((s) => s.ids)
  const toggleCompare = useCompareStore((s) => s.toggle)
  const removeCompare = useCompareStore((s) => s.remove)
  const like = useLikeToggle()

  return {
    selectedId,
    hoverId,
    compareIds,
    likedIds: items.filter(like.isLiked).map((item) => item.id),
    zoomRequest,
    select: setSelectedId,
    /** 고르고 지도에서 그 곳으로 확대한다 (목록 행) */
    focus: (id: number) => {
      setSelectedId(id)
      setZoomRequest((n) => n + 1)
    },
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
