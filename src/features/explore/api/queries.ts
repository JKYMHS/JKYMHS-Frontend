import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { useCompareStore } from '@/features/compare'
import { AppError } from '@/shared/api'
import { festivalDday, formatPeriod } from '@/shared/lib/date'
import { appToday } from '@/shared/lib/today'
import { useDebouncedValue } from '@/shared/lib/use-debounced-value'
import { regionLabel, toContentItem } from '../model/mappers'
import type { ContentItem } from '../model/types'
import { contentApi, wishApi } from './requests'
import type { ContentListParams, WishListParams } from './types'

export const contentKeys = {
  all: ['contents'] as const,
  list: (params: Omit<ContentListParams, 'cursor'>) => ['contents', 'list', params] as const,
  lookup: (ids: number[]) => ['contents', 'lookup', ids] as const,
  regions: ['regions'] as const,
}
export const wishKeys = {
  all: ['wishes'] as const,
  list: (params: Omit<WishListParams, 'cursor'>) => ['wishes', 'list', params] as const,
}

const PAGE_SIZE = 20

/** 탐색 목록 (FUNC-002-01~03): 20개씩 커서 무한 스크롤 */
export function useContentList(params: Omit<ContentListParams, 'cursor' | 'size'>) {
  const query = useInfiniteQuery({
    queryKey: contentKeys.list(params),
    queryFn: ({ pageParam }) => contentApi.list({ ...params, cursor: pageParam, size: PAGE_SIZE }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.hasNext ? (last.nextCursor ?? undefined) : undefined),
    placeholderData: keepPreviousData,
  })
  const first = query.data?.pages[0]
  const today = first?.asOf ?? appToday()
  const items = useMemo(
    () => query.data?.pages.flatMap((p) => p.items.map((dto) => toContentItem(dto, today))) ?? [],
    [query.data, today],
  )
  return { ...query, items, counts: first?.counts, asOf: first?.asOf }
}

/** 찜 목록 (FUNC-002-06) */
export function useWishList(params: Omit<WishListParams, 'cursor' | 'size'>) {
  const query = useInfiniteQuery({
    queryKey: wishKeys.list(params),
    queryFn: ({ pageParam }) => wishApi.list({ ...params, cursor: pageParam, size: PAGE_SIZE }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.hasNext ? (last.nextCursor ?? undefined) : undefined),
    placeholderData: keepPreviousData,
  })
  const today = appToday()
  const items = useMemo(
    () =>
      query.data?.pages.flatMap((p) =>
        p.items.filter((i) => !i.deleted).map((dto) => toContentItem(dto, today)),
      ) ?? [],
    [query.data, today],
  )
  return { ...query, items, counts: query.data?.pages[0]?.counts }
}

/** 비교 담기 목록의 최신 정보 (FUNC-002-08). 삭제된 콘텐츠는 목록에서 뺀다 */
export function useCompareItems() {
  const ids = useCompareStore((s) => s.ids)
  const prune = useCompareStore((s) => s.prune)
  const query = useQuery({
    queryKey: contentKeys.lookup(ids),
    queryFn: () => contentApi.lookup(ids.slice(0, 50)),
    enabled: ids.length > 0,
    placeholderData: keepPreviousData,
  })
  const missing = query.data?.missingIds
  useEffect(() => {
    if (missing?.length) prune(missing)
  }, [missing, prune])
  const today = appToday()
  const items = useMemo(() => {
    const byId = new Map(query.data?.items.map((dto) => [dto.id, toContentItem(dto, today)]))
    return ids.flatMap((id) => byId.get(id) ?? [])
  }, [query.data, ids, today])
  return { ids, items }
}

/**
 * 찜 토글 (FUNC-002-05): 낙관적 업데이트, 실패하면 되돌리고 안내, 처리 중인 곳은 다시 누르지 않는다.
 */
export function useLikeToggle() {
  const client = useQueryClient()
  const [overrides, setOverrides] = useState<Record<number, boolean>>({})
  const [pending, setPending] = useState<number[]>([])
  const [error, setError] = useState<string>()
  const mutation = useMutation({
    mutationFn: ({ id, like }: { id: number; like: boolean }) =>
      like ? wishApi.add(id) : wishApi.remove(id),
    onMutate: ({ id, like }) => {
      setPending((p) => [...p, id])
      setOverrides((o) => ({ ...o, [id]: like }))
    },
    onError: (e, { id, like }) => {
      setOverrides((o) => ({ ...o, [id]: !like }))
      setError(e instanceof AppError ? e.message : '찜하지 못했어요. 다시 시도해 주세요.')
    },
    onSettled: (_data, _e, { id }) => {
      setPending((p) => p.filter((v) => v !== id))
      // 보고 있는 목록은 그대로 두고(뺀 곳도 다시 찜할 수 있게) 다음에 열 때 새로 받는다
      void client.invalidateQueries({ queryKey: wishKeys.all, refetchType: 'none' })
      void client.invalidateQueries({ queryKey: contentKeys.all, refetchType: 'none' })
    },
  })
  return {
    isLiked: (item: Pick<ContentItem, 'id' | 'liked'>) => overrides[item.id] ?? item.liked,
    toggle: (item: Pick<ContentItem, 'id' | 'liked'>) => {
      if (pending.includes(item.id)) return
      mutation.mutate({ id: item.id, like: !(overrides[item.id] ?? item.liked) })
    },
    error,
    clearError: () => setError(undefined),
  }
}

/** 지역 목록 (REGION_LIST). 시·도 아래 시·군·구 */
export function useRegions() {
  return useQuery({
    queryKey: contentKeys.regions,
    queryFn: contentApi.regions,
    staleTime: Infinity,
  })
}

/** "서울 · 중구" 같은 선택지. 시·군·구가 없는 시·도는 시·도 이름만 */
export function useRegionOptions() {
  const { data } = useRegions()
  return useMemo(
    () =>
      data?.regions.flatMap((sido) =>
        sido.children.length
          ? sido.children.map((d) => ({ id: d.id, label: `${sido.name} · ${d.name}` }))
          : [{ id: sido.id, label: sido.name }],
      ) ?? [],
    [data],
  )
}

export type AutocompleteItem = {
  key: string
  title: string
  meta: string
  /** 메타 중 숫자 글꼴로 쓰는 부분 */
  metaMono?: string
  dday?: string
  /** 누르면 갈 주소 */
  to: string
  icon?: boolean
}
export type AutocompleteGroup = { label: '관광지' | '축제' | '지역'; items: AutocompleteItem[] }

const OPEN_TEXT = { open: '운영 중', soon: '곧 마감', closed: '오늘 휴무' } as const

/** 자동완성 (FUNC-002-07): 2자 이상, 300ms 디바운스, 최대 10개를 관광지·축제·지역으로 묶는다 */
export function useAutocomplete(query: string) {
  const q = useDebouncedValue(query.trim(), 300)
  const { data } = useQuery({
    queryKey: ['contents', 'autocomplete', q],
    queryFn: () => contentApi.autocomplete({ q }),
    enabled: q.length >= 2,
    placeholderData: keepPreviousData,
  })
  return useMemo<AutocompleteGroup[]>(() => {
    if (!data || q.length < 2) return []
    const today = appToday()
    const groups: AutocompleteGroup[] = [
      {
        label: '관광지',
        items: data.places.map((p) => ({
          key: `p-${p.id}`,
          title: p.name,
          meta:
            [regionLabel(p), p.category, p.openStatus && OPEN_TEXT[p.openStatus]]
              .filter(Boolean)
              .join(' · ') + (p.openStatus === 'open' && p.closeTime ? ` ~${p.closeTime}` : ''),
          to: `/places/${p.id}`,
        })),
      },
      {
        label: '축제',
        items: data.festivals.map((f) => ({
          key: `f-${f.id}`,
          title: f.name,
          meta: `${regionLabel(f)} · `,
          metaMono: f.startDate && f.endDate ? formatPeriod(f.startDate, f.endDate) : undefined,
          dday: f.startDate && f.endDate ? festivalDday(f.startDate, f.endDate, today) : undefined,
          to: `/places/${f.id}`,
        })),
      },
      {
        label: '지역',
        items: data.regions.map((r) => ({
          key: `r-${r.regionId}`,
          title: r.parentName ? `${r.parentName} ${r.name}` : r.name,
          meta: '이 지역의 축제와 관광지',
          to: `/explore?region=${r.regionId}`,
          icon: true,
        })),
      },
    ]
    // 합쳐서 최대 10개
    let left = 10
    return groups
      .map((g) => {
        const items = g.items.slice(0, left)
        left -= items.length
        return { ...g, items }
      })
      .filter((g) => g.items.length > 0)
  }, [data, q])
}
