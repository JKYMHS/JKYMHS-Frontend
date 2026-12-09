import { Link } from 'react-router'
import { ExploreMarker, GeoMap, GeoPin, type GeoBounds, type MapView } from '@/shared/map'
import { DdayBadge, OpenStatusChip, StatusChip, ThumbImage } from '@/shared/ui'
import type { ContentItem } from '../model/types'
import type { ContentSelection } from '../model/use-content-selection'

function SelectedCard({
  item,
  compared,
  onToggleCompare,
}: {
  item: ContentItem
  compared: boolean
  onToggleCompare: () => void
}) {
  return (
    <div className="pointer-events-auto w-[280px] overflow-hidden rounded-[14px] bg-white shadow-[0_10px_28px_rgba(30,36,32,.2)]">
      <div className="relative h-[120px]" style={{ background: item.thumb }}>
        <ThumbImage src={item.thumbnailUrl} />
        {item.kind === 'festival' ? (
          <>
            <StatusChip status={item.status} className="absolute top-2.5 left-2.5" />
            <DdayBadge className="absolute top-2.5 right-2.5">{item.dday}</DdayBadge>
          </>
        ) : (
          <>
            <OpenStatusChip status={item.openStatus} className="absolute top-2.5 left-2.5" />
            <DdayBadge className="absolute top-2.5 right-2.5">{item.hours}</DdayBadge>
          </>
        )}
      </div>
      <div className="flex flex-col gap-1 px-3.5 pt-3 pb-3.5">
        <span className="text-base font-bold">{item.name}</span>
        <span className="text-[13px] text-sub">
          {item.kind === 'festival' ? (
            <>
              {item.region} · <span className="font-mono text-xs">{item.period}</span>
            </>
          ) : (
            item.region
          )}
        </span>
        <div className="mt-2 flex gap-2">
          <Link
            to={`/places/${item.id}`}
            className="grid h-9 flex-1 place-items-center rounded-[9px] bg-sky-soft text-[13px] font-semibold text-sky-text"
          >
            자세히
          </Link>
          <button
            type="button"
            onClick={onToggleCompare}
            className="grid h-9 flex-1 place-items-center rounded-[9px] border border-line text-[13px] font-semibold text-sky-text"
          >
            {compared ? '비교에서 빼기' : '비교에 담기'}
          </button>
        </div>
      </div>
    </div>
  )
}

/** 카드 아래 비워 두는 칸. 고른 마커(높이 약 54)가 카드에 가리지 않게 한다 */
const CARD_GAP = 'pb-[62px]'
/** 마커 끝에서 카드 윗변까지 (카드 높이 약 232 + 빈 칸 62) */
const CARD_CLEARANCE = 300

/** 탐색·찜 지도: 번호 마커 + 선택한 곳 카드. 위경도로 그린다 (TRD 9장) */
export function ContentMap({
  items,
  selection,
  showCard = true,
  road = false,
  onBoundsChange,
  initialView,
  onViewChange,
  zoomControl = false,
}: {
  items: ContentItem[]
  selection: ContentSelection
  showCard?: boolean
  road?: boolean
  /** "이 지역에서 다시 찾기"에 쓸 현재 지도 범위 */
  onBoundsChange?: (bounds: GeoBounds) => void
  /** 돌아왔을 때 되돌릴 지도 화면 */
  initialView?: MapView
  onViewChange?: (view: MapView) => void
  /** 오른쪽 아래 [+] [−] 버튼 */
  zoomControl?: boolean
}) {
  const selected = items.find((item) => item.id === selection.selectedId)
  return (
    <GeoMap
      fit={items.map((item) => item.position)}
      road={road}
      onBoundsChange={onBoundsChange}
      initialView={initialView}
      onViewChange={onViewChange}
      focus={selected?.position}
      focusClearance={showCard ? CARD_CLEARANCE : 0}
      zoomRequest={selection.zoomRequest}
      zoomControl={zoomControl}
    >
      {items.map((item, i) => {
        const state =
          item.id === selection.selectedId
            ? 'selected'
            : item.id === selection.hoverId
              ? 'hover'
              : 'default'
        const dimmed =
          item.kind === 'festival' ? item.status === '종료' : item.openStatus === 'closed'
        return (
          <ExploreMarker
            key={item.id}
            position={item.position}
            n={i + 1}
            state={state}
            dimmed={dimmed}
            label={item.name}
            onClick={() => selection.select(item.id)}
            onHover={(on) => selection.hover(on ? item.id : undefined)}
          />
        )
      })}
      {showCard && selected && (
        <GeoPin
          position={selected.position}
          anchor="bottom"
          z={20}
          className={`pointer-events-none ${CARD_GAP}`}
        >
          <SelectedCard
            item={selected}
            compared={selection.compareIds.includes(selected.id)}
            onToggleCompare={() => selection.toggleCompare(selected.id)}
          />
        </GeoPin>
      )}
    </GeoMap>
  )
}
