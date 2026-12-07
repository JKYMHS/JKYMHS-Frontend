import { ArrowUpRight, ChevronLeft, Heart, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { LoginRequiredModal, useSession, type LoginGateReason } from '@/features/auth'
import { IO_LABEL, STATUS_LABEL, regionLabel, useLikeToggle } from '@/features/explore'
import {
  ImageGalleryModal,
  useNearbyPicks,
  usePlaceDetail,
  type ContentDetailResponse,
} from '@/features/place'
import { MUST_VISIT_LIMIT } from '@/features/recommend'
import { PlaceToTripFlow } from '@/features/trip'
import { cn } from '@/shared/lib/cn'
import { festivalDday, formatPeriod } from '@/shared/lib/date'
import { compactCount, distanceLabel } from '@/shared/lib/number'
import { appToday } from '@/shared/lib/today'
import { GeoCircle, GeoMap, GeoPin, MapPanel, NumberMarker } from '@/shared/map'
import {
  Button,
  Checkbox,
  DdayBadge,
  LeftPanel,
  OpenStatusChip,
  PanelTray,
  SplitLayout,
  StatusChip,
  ThumbImage,
  Toast,
} from '@/shared/ui'

/** 함께 가기 좋은 곳: 최대 4곳, 상세 장소와 합쳐 5곳 (PRD 002-09) */
const NEARBY_MAX = 4
/** 도보 15분 반경 ≈ 1km */
const WALK_RADIUS = 1000
const THUMBS = ['#E3E8EC', '#D6DEE4', '#E8ECEF', '#DCE3E8']

function isGateReason(value: string | null): value is LoginGateReason {
  return value === 'wish' || value === 'recommend' || value === 'compare' || value === 'trip'
}

function infoRows(d: ContentDetailResponse) {
  const rows: { label: string; value: string; mono?: boolean }[] = []
  if (d.startDate && d.endDate) {
    rows.push({
      label: '기간',
      // 같은 해면 앞에만 연도, 해가 다르면 formatPeriod가 양쪽에 연도를 붙인다
      value:
        d.startDate.slice(0, 4) === d.endDate.slice(0, 4)
          ? `${d.startDate.slice(0, 4)}.${formatPeriod(d.startDate, d.endDate)}`
          : formatPeriod(d.startDate, d.endDate),
      mono: true,
    })
  }
  const hours =
    d.eventStartTime && d.eventEndTime
      ? `${d.eventStartTime} – ${d.eventEndTime}`
      : d.operatingHours
  if (hours) rows.push({ label: '운영 시간', value: hours, mono: true })
  if (d.restDateRaw) rows.push({ label: '쉬는 날', value: d.restDateRaw })
  const where = d.eventPlace ?? d.address
  if (where) rows.push({ label: '장소', value: where })
  if (d.fee) rows.push({ label: '요금', value: d.fee })
  return rows
}

/** 상세 (디자인 05, 비로그인 찜 14-1) · FUNC-002-04, 05, 09, 004-06 · CONTENT_DETAIL */
export default function PlaceDetailPage() {
  const id = Number(useParams().id)
  const detail = usePlaceDetail(id)
  if (detail.isError) {
    return (
      <p role="alert" className="p-10 text-sm text-sub">
        {detail.error.message}{' '}
        <Link to="/explore" className="font-semibold text-sky-text">
          목록으로
        </Link>
      </p>
    )
  }
  if (!detail.data) return <p className="p-10 text-sm text-sub">불러오는 중이에요</p>
  return <PlaceDetailView key={id} place={detail.data} />
}

function PlaceDetailView({ place }: { place: ContentDetailResponse }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { isLoggedIn } = useSession()
  const like = useLikeToggle()
  const liked = like.isLiked(place)
  const nearby = (useNearbyPicks(place.id).data?.items ?? []).slice(0, NEARBY_MAX)
  const [checked, setChecked] = useState<number[]>([])
  const initialGate = params.get('modal')
  const [gate, setGate] = useState<LoginGateReason | undefined>(
    !isLoggedIn && isGateReason(initialGate) ? initialGate : undefined,
  )
  const [tripOpen, setTripOpen] = useState(isLoggedIn && params.get('modal') === 'add')
  const [added, setAdded] = useState<{ tripId: number; title: string }>()
  const [gallery, setGallery] = useState<number>()

  const isFestival = place.kind === 'festival'
  const today = appToday()
  const imageCount = Math.max(place.images.length, 1)
  const extra = Math.max(imageCount - 2, 0)
  const period =
    place.startDate && place.endDate ? formatPeriod(place.startDate, place.endDate) : ''
  const region = regionLabel(place)

  const guard = (reason: LoginGateReason, run: () => void) => (isLoggedIn ? run() : setGate(reason))
  const toggleNearby = (nid: number) =>
    setChecked((list) => (list.includes(nid) ? list.filter((v) => v !== nid) : [...list, nid]))
  // 상세 장소 + 체크한 곳을 꼭 포함할 장소로 넘긴다 (PRD 002-09, 10곳 한도 안)
  const recommend = () =>
    navigate('/recommend?step=5', {
      state: { mustVisitIds: [place.id, ...checked].slice(0, MUST_VISIT_LIMIT) },
    })

  return (
    <SplitLayout
      left={
        <LeftPanel>
          <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-8 pt-5 pb-[100px] *:shrink-0">
            <nav aria-label="위치" className="flex items-center gap-1 text-[13px] text-sub">
              <Link
                to={`/explore${isFestival ? '' : '?tab=place'}`}
                className="flex items-center hover:text-ink"
              >
                <ChevronLeft size={13} />
                {isFestival ? '축제 목록' : '관광지 목록'}
              </Link>
              <span className="text-line-strong">/</span>
              {region}
            </nav>
            <div className="grid h-[280px] grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-2">
              <button
                type="button"
                aria-label="대표 사진 크게 보기"
                onClick={() => setGallery(0)}
                className="grid place-items-center overflow-hidden rounded-[14px] bg-map text-xs text-sub hover:brightness-[.97]"
              >
                {place.images[0] || place.thumbnailUrl ? (
                  <img
                    src={place.images[0] || place.thumbnailUrl!}
                    alt=""
                    className="size-full object-cover"
                  />
                ) : (
                  '대표 이미지'
                )}
              </button>
              <div className="grid grid-rows-2 gap-2">
                <button
                  type="button"
                  aria-label="사진 2 크게 보기"
                  onClick={() => setGallery(Math.min(1, imageCount - 1))}
                  className="overflow-hidden rounded-[14px] bg-[#E3E8EC] hover:brightness-[.97]"
                >
                  {place.images[1] && (
                    <img src={place.images[1]} alt="" className="size-full object-cover" />
                  )}
                </button>
                <button
                  type="button"
                  aria-label={extra > 0 ? `사진 ${extra}장 더 보기` : '사진 모두 보기'}
                  onClick={() => setGallery(Math.min(2, imageCount - 1))}
                  className="grid place-items-center rounded-[14px] bg-[#D6DEE4] text-[13px] font-semibold text-sub hover:brightness-[.97]"
                >
                  {extra > 0 ? `+${extra}` : '사진'}
                </button>
              </div>
            </div>
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center gap-2">
                {isFestival && place.status && place.startDate && place.endDate ? (
                  <>
                    <StatusChip status={STATUS_LABEL[place.status]} className="text-xs" />
                    <DdayBadge>{festivalDday(place.startDate, place.endDate, today)}</DdayBadge>
                  </>
                ) : (
                  place.openStatus && <OpenStatusChip status={place.openStatus} />
                )}
                <span className="ml-1 flex gap-1.5">
                  <span className="flex h-[26px] items-center gap-1.5 rounded-full bg-sky-soft px-2.5 text-[13px] font-semibold text-sky-text">
                    인기{' '}
                    <span className="font-mono font-bold text-[#0A3A5C]">{place.popularity}</span>
                  </span>
                  <span className="flex h-[26px] items-center gap-1.5 rounded-full bg-[#FDEEEA] px-2.5 text-[13px] font-semibold text-[#B8401F]">
                    <Heart size={12} fill="currentColor" strokeWidth={0} className="text-like" />찜{' '}
                    <span className="font-mono font-bold text-[#7A2A14]">
                      {compactCount(place.wishCount)}
                    </span>
                  </span>
                  {place.io && (
                    <span className="flex h-[26px] items-center rounded-full bg-field px-2.5 text-[13px] font-semibold text-sub">
                      {IO_LABEL[place.io]}
                    </span>
                  )}
                </span>
              </div>
              <h1 className="text-[32px] font-bold tracking-[-0.02em]">{place.name}</h1>
              {place.overview && (
                <p className="text-[15px] leading-relaxed text-[#3E4640]">{place.overview}</p>
              )}
            </div>
            {!place.detailAvailable && (
              <p role="status" className="rounded-lg bg-field px-3 py-2 text-[13px] text-sub">
                상세 정보 일부를 불러오지 못했어요. 잠시 후 다시 열어 주세요
              </p>
            )}
            <dl className="flex flex-col border-b border-surface">
              {infoRows(place).map((row) => (
                <div
                  key={row.label}
                  className="grid grid-cols-[96px_1fr] border-t border-surface py-3 text-sm"
                >
                  <dt className="text-sub">{row.label}</dt>
                  <dd className={cn(row.mono && 'font-mono font-medium')}>{row.value}</dd>
                </div>
              ))}
            </dl>
            <section className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between">
                <h2 className="text-[17px] font-bold">함께 가기 좋은 곳</h2>
                <span className="text-xs text-sub">체크하면 코스에 같이 담겨요</span>
              </div>
              {nearby.length === 0 && (
                <p className="py-2 text-sm text-sub">도보 15분 안에 함께 갈 만한 곳이 없어요</p>
              )}
              {nearby.map((p, i) => (
                <label
                  key={p.id}
                  className="-mx-3 grid cursor-pointer grid-cols-[28px_minmax(0,1fr)_90px] items-center gap-3 rounded-[10px] px-3 py-2 hover:bg-[#F5F8FA]"
                >
                  <Checkbox
                    size="sm"
                    checked={checked.includes(p.id)}
                    onCheckedChange={() => toggleNearby(p.id)}
                    label={`${p.name} 코스에 같이 담기`}
                  />
                  <span className="flex items-center gap-3">
                    <span
                      className="relative h-9 w-12 shrink-0 overflow-hidden rounded-[7px]"
                      style={{ background: THUMBS[i % THUMBS.length] }}
                    >
                      <ThumbImage src={p.thumbnailUrl} />
                    </span>
                    <span className="flex flex-col gap-0.5">
                      <span className="text-[15px] font-semibold">{p.name}</span>
                      <span className="text-xs text-sub">{p.category}</span>
                    </span>
                  </span>
                  <span className="text-right font-mono text-xs font-medium text-sub">
                    도보 {p.walkMinutes}분
                    <span className="sr-only"> · {distanceLabel(p.distanceMeters)}</span>
                  </span>
                </label>
              ))}
            </section>
          </div>
          <PanelTray className="gap-2">
            <Button
              variant="secondary"
              size="sm"
              className="px-3.5"
              aria-pressed={liked}
              onClick={() => guard('wish', () => like.toggle(place))}
            >
              <Heart size={14} fill={liked ? 'currentColor' : 'none'} className="text-like" />
              {liked ? '찜함' : '찜하기'}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="px-3.5"
              onClick={() => guard('trip', () => setTripOpen(true))}
            >
              <Plus size={14} strokeWidth={2.5} />
              일정에 추가
            </Button>
            <span className="flex-1" />
            <span className="text-[13px] text-sub">
              함께 <span className="font-mono">+{checked.length}</span>
            </span>
            <Button size="sm" onClick={() => guard('recommend', recommend)}>
              이 장소로 코스 추천받기
            </Button>
          </PanelTray>
        </LeftPanel>
      }
      right={
        <>
          <GeoMap river="high" fit={[place, ...nearby]}>
            <GeoCircle center={place} radius={WALK_RADIUS} />
            <GeoPin position={place} z={6}>
              <span className="block size-10 rounded-full border-[3px] border-white bg-sky shadow-[0_0_0_8px_rgba(30,157,235,.2),0_2px_8px_rgba(30,36,32,.25)]" />
            </GeoPin>
            <GeoPin position={place} anchor="bottom" z={7} className="-mt-[30px]">
              <span className="rounded-lg bg-white px-2.5 py-1.5 text-[13px] font-bold whitespace-nowrap shadow-[0_2px_8px_rgba(30,36,32,.14)]">
                {place.name}
              </span>
            </GeoPin>
            {nearby.map((p, i) => (
              <NumberMarker
                key={p.id}
                position={p}
                n={i + 1}
                size={26}
                color={checked.includes(p.id) ? '#1E9DEB' : '#1E2420'}
                className="text-[11px]"
              />
            ))}
          </GeoMap>
          <MapPanel className="top-4 left-4 rounded-[10px] px-3.5 py-2.5 text-[13px] text-sub">
            점선 원 = 도보 15분 반경
          </MapPanel>
          <a
            href={`https://map.kakao.com/link/to/${encodeURIComponent(place.name)},${place.lat},${place.lng}`}
            target="_blank"
            rel="noreferrer"
            className="absolute top-4 right-4 z-20 flex items-center gap-1 rounded-full bg-white px-4 py-[9px] text-sm font-semibold shadow-[0_2px_8px_rgba(30,36,32,.14)]"
          >
            길찾기 <ArrowUpRight size={14} strokeWidth={2.5} />
          </a>
          {gate && (
            <LoginRequiredModal
              open
              onOpenChange={(open) => !open && setGate(undefined)}
              reason={gate}
              targetName={gate === 'wish' ? place.name : undefined}
            />
          )}
          {tripOpen && (
            <PlaceToTripFlow
              content={{ id: place.id, name: place.name, period }}
              onClose={() => setTripOpen(false)}
              onAdded={(result) => {
                setTripOpen(false)
                setAdded(result)
              }}
            />
          )}
          {gallery !== undefined && (
            <ImageGalleryModal
              open
              onOpenChange={() => setGallery(undefined)}
              title={place.name}
              count={imageCount}
              index={gallery}
              onIndexChange={setGallery}
            />
          )}
          {added && (
            <Toast
              onClose={() => setAdded(undefined)}
              action={
                <button
                  type="button"
                  onClick={() => navigate(`/trips/${added.tripId}`)}
                  className="rounded-full bg-sky px-3.5 py-[7px] font-semibold"
                >
                  여행 보기
                </button>
              }
            >
              {added.title}에 담았어요
            </Toast>
          )}
          {like.error && <Toast onClose={like.clearError}>{like.error}</Toast>}
        </>
      }
    />
  )
}
