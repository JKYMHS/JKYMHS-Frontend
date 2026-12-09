import { RotateCw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { LoginRequiredModal, useSession, type LoginGateReason } from '@/features/auth'
import {
  CompareTray,
  ContentMap,
  ContentTable,
  ContentTableHeader,
  useCompareItems,
  useContentList,
  useContentSelection,
  useExploreViewStore,
  readExploreView,
  type ContentChip,
  type ContentItem,
  type ContentSort,
} from '@/features/explore'
import { limitCompareForRecommend } from '@/features/recommend'
import { formatMonthDay, weekdayName } from '@/shared/lib/date'
import { bboxParam, ZoomControl, type GeoBounds } from '@/shared/map'
import { Chip, LeftPanel, SplitLayout, Tabs, Toast } from '@/shared/ui'

type Tab = 'festival' | 'place'

/** 빠른 필터 칩 (PRD 002-02). 하나만 고른다 */
const CHIPS: Record<Tab, { code: ContentChip; label: string }[]> = {
  festival: [
    { code: 'all', label: '전체' },
    { code: 'ongoing', label: '지금 진행중' },
    { code: 'weekend', label: '이번 주말' },
    { code: 'popular800', label: '인기 800+' },
  ],
  place: [
    { code: 'all', label: '전체' },
    { code: 'open_now', label: '지금 운영 중' },
    { code: 'palace_village', label: '고궁·마을' },
    { code: 'museum_exhibit', label: '박물관·전시' },
    { code: 'view_park', label: '전망·공원' },
  ],
}
const SORTS: Record<Tab, { code: ContentSort; label: string }[]> = {
  festival: [
    { code: 'latest', label: '최신순' },
    { code: 'popular', label: '인기순' },
  ],
  place: [
    { code: 'popular', label: '인기순' },
    { code: 'name', label: '이름순' },
  ],
}
/** 칩 버튼은 없지만 검색 시작의 추천 칩으로 들어오는 조건 (PRD 002-07) */
const EXTRA_CHIPS: ContentChip[] = ['night', 'with_kids']
const ALL_CHIPS = [...CHIPS.festival, ...CHIPS.place]
  .map((c) => c.code as string)
  .concat(EXTRA_CHIPS)

/** 탐색 홈 (디자인 04 축제 탭, 04-2 관광지 탭) · FUNC-002-01~03, 07, 08 · CONTENT_LIST */
export default function ExplorePage() {
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('tab') === 'place' ? 'place' : 'festival'
  // 탭을 바꾸면 칩·정렬·지도 범위는 처음으로, 검색어는 유지 (PRD 002-02)
  return (
    <ExploreTab
      key={tab}
      tab={tab}
      onTabChange={(t) => {
        const next = new URLSearchParams()
        const q = params.get('q')
        if (q) next.set('q', q)
        next.set('tab', t)
        setParams(next)
      }}
    />
  )
}

function ExploreTab({ tab, onTabChange }: { tab: Tab; onTabChange: (tab: Tab) => void }) {
  const navigate = useNavigate()
  const { isLoggedIn } = useSession()
  const [params, setParams] = useSearchParams()
  const chipParam = params.get('chip')
  const chip = (chipParam && ALL_CHIPS.includes(chipParam) ? chipParam : 'all') as ContentChip
  const sort = (params.get('sort') as ContentSort | null) ?? SORTS[tab][0].code
  const q = params.get('q') ?? undefined
  const regionId = params.get('region') ? Number(params.get('region')) : undefined
  const bbox = params.get('bbox') ?? undefined

  const list = useContentList({ tab, chip, sort, q, regionId, bbox })
  const { items } = list
  // 자세히 보고 돌아오면 보던 지도 화면과 고른 곳을 되살린다
  const viewKey = [tab, chip, sort, q, regionId, bbox].join('|')
  const [saved] = useState(() => readExploreView(viewKey))
  const saveView = useExploreViewStore((s) => s.save)
  const selection = useContentSelection({ items, selectedId: saved?.selectedId })
  useEffect(() => {
    saveView(viewKey, { selectedId: selection.selectedId })
  }, [viewKey, selection.selectedId, saveView])
  const compare = useCompareItems()
  const [mapBounds, setMapBounds] = useState<GeoBounds>()
  // 화면 목록에서 14-2 "비교 바" 상황을 바로 열 수 있게 한다
  const [gate, setGate] = useState<{ reason: LoginGateReason; name?: string } | undefined>(
    !isLoggedIn && params.get('modal') === 'compare' ? { reason: 'compare' } : undefined,
  )

  const setParam = (key: string, value?: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next)
  }
  const onLike = (item: ContentItem) => {
    if (!isLoggedIn) return setGate({ reason: 'wish', name: item.name })
    selection.toggleLike(item.id)
  }
  const onRecommend = () => {
    if (!isLoggedIn) return setGate({ reason: 'compare' })
    navigate('/recommend?step=5', {
      state: { mustVisitIds: limitCompareForRecommend(selection.compareIds) },
    })
  }
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = list
  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

  const total = tab === 'festival' ? list.counts?.festival : list.counts?.place

  return (
    <SplitLayout
      left={
        <LeftPanel>
          <div className="flex flex-col gap-3.5 px-6 pt-[18px]">
            <div className="flex items-center justify-between border-b border-line">
              <Tabs
                label="콘텐츠 종류"
                value={tab}
                onChange={onTabChange}
                items={[
                  { value: 'festival', label: '축제', count: list.counts?.festival ?? 0 },
                  { value: 'place', label: '관광지', count: list.counts?.place ?? 0 },
                ]}
              />
              <span className="pb-2 text-[13px] text-sub">
                {q ? `"${q}"` : '전체 지역'} · 결과{' '}
                <span className="font-mono font-semibold text-sky-text">{total ?? 0}</span>
                {tab === 'place' && list.asOf && (
                  <>
                    {' '}
                    · 오늘{' '}
                    <span className="font-mono font-semibold text-ink">
                      {formatMonthDay(list.asOf)}
                    </span>{' '}
                    {weekdayName(list.asOf)} 기준
                  </>
                )}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {CHIPS[tab].map((c) => (
                <Chip
                  key={c.code}
                  selected={chip === c.code}
                  onClick={() => setParam('chip', c.code === 'all' ? undefined : c.code)}
                >
                  {c.label}
                </Chip>
              ))}
              <label className="ml-auto flex items-center gap-1.5 text-[13px] text-sub">
                <span className="sr-only">정렬</span>
                <select
                  aria-label="정렬"
                  value={sort}
                  onChange={(e) => setParam('sort', e.target.value)}
                  className="cursor-pointer bg-transparent font-semibold text-ink outline-none"
                >
                  {SORTS[tab].map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
          <ContentTableHeader statusLabel={tab === 'festival' ? '상태' : '오늘 운영'} />
          <ContentTable
            items={items}
            selection={selection}
            onLike={onLike}
            onEndReached={loadMore}
            empty={
              list.isPending
                ? '불러오는 중이에요'
                : list.isError
                  ? list.error.message
                  : '조건에 맞는 곳이 없어요'
            }
          />
          <CompareTray
            items={compare.items}
            onRemove={selection.removeCompare}
            actionLabel="이 장소들로 코스 추천"
            onAction={onRecommend}
          />
        </LeftPanel>
      }
      right={
        <>
          <ContentMap
            items={items}
            selection={selection}
            road
            onBoundsChange={setMapBounds}
            initialView={saved?.map}
            onViewChange={(map) => saveView(viewKey, { map })}
          />
          <button
            type="button"
            disabled={!mapBounds}
            onClick={() => mapBounds && setParam('bbox', bboxParam(mapBounds))}
            className="absolute top-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-white px-4 py-[9px] text-sm font-semibold text-sky-text shadow-[0_2px_8px_rgba(30,36,32,.14)]"
          >
            <RotateCw size={14} strokeWidth={2.5} />이 지역에서 다시 찾기
          </button>
          <ZoomControl />
          {gate && (
            <LoginRequiredModal
              open
              onOpenChange={(open) => !open && setGate(undefined)}
              reason={gate.reason}
              targetName={gate.name}
            />
          )}
          {selection.likeError && (
            <Toast onClose={selection.clearLikeError}>{selection.likeError}</Toast>
          )}
        </>
      }
    />
  )
}
