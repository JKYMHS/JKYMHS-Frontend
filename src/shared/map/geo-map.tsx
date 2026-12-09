import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { Circle, CustomOverlayMap, Map, Polyline, useKakaoLoader } from 'react-kakao-maps-sdk'
import { env } from '@/shared/config/env'
import { cn } from '@/shared/lib/cn'
import { MapCanvas, MapPin, ZoomControl, type MapPoint } from './map-canvas'
import { boundsOf, DEFAULT_CENTER, projector, type GeoBounds } from './geo-bounds'
import type { LatLng } from './polyline'
import { RouteLine, type RouteMode } from './route-line'

/**
 * 위경도로 그리는 지도 (TRD 9장).
 * - 카카오맵 키(VITE_KAKAO_MAP_APP_KEY)가 있으면 카카오맵 위에 그린다
 * - 키가 없거나 SDK를 못 불러오면 정적 바탕(MapCanvas)에 좌표를 비율로 옮겨 그린다. 표·타임라인은 그대로 쓸 수 있다 (PRD 003-06)
 * 마커·선은 GeoPin·GeoLine·GeoCircle로 넣으면 두 모드에서 같은 모양으로 나온다.
 */

/**
 * 사용자가 마지막으로 보던 지도 중심·확대 수준. fitKey는 그때 맞춘 점들이라,
 * 같은 점들로 다시 그릴 때만 이 화면으로 되돌린다 (다른 목록이면 새로 맞춘다)
 */
export type MapView = { lat: number; lng: number; level: number; fitKey: string }

/** 카드가 지도 가장자리·위쪽 버튼(이 지역에서 다시 찾기)에 닿지 않게 두는 여백 */
const FOCUS_MARGIN = { top: 64, side: 150 }
/** 목록에서 고른 곳을 보여 줄 확대 수준 (카카오맵 4 ≈ 동네 골목이 보이는 정도) */
const FOCUS_LEVEL = 4
/** 카카오맵 확대 수준 범위. 1이 가장 가깝다 */
const MIN_LEVEL = 1
const MAX_LEVEL = 14

const fitKeyOf = (fit: LatLng[]) => fit.map((p) => `${p.lat},${p.lng}`).join('|')

type GeoContext =
  | { mode: 'static'; project: (p: LatLng) => MapPoint; metersToPercent: (m: number) => number }
  | { mode: 'kakao' }

const Ctx = createContext<GeoContext | null>(null)

function useGeo() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('GeoPin·GeoLine은 GeoMap 안에서 써야 합니다')
  return ctx
}

type GeoMapProps = {
  /** 이 점들이 모두 보이게 맞춘다 */
  fit: LatLng[]
  river?: 'middle' | 'high' | 'low' | 'none'
  road?: boolean
  /** 지도 범위가 정해지거나 바뀔 때 ("이 지역에서 다시 찾기") */
  onBoundsChange?: (bounds: GeoBounds) => void
  /** 처음 그릴 때 되돌릴 화면 (카카오맵만) */
  initialView?: MapView
  /** 사용자가 옮기거나 확대해 화면이 멈출 때마다 알린다 (카카오맵만) */
  onViewChange?: (view: MapView) => void
  /**
   * 고른 점. 바뀌면 그 위에 뜨는 카드(높이 focusClearance px)가 지도 밖으로 잘리지 않게
   * 필요한 만큼만 지도를 옮긴다 (카카오맵만)
   */
  focus?: LatLng
  focusClearance?: number
  /**
   * 값이 바뀔 때마다 focus로 확대해 가운데 둔다 (목록에서 고를 때). 이미 더 가까이 보고 있으면
   * 확대 수준은 그대로 둔다 (카카오맵만)
   */
  zoomRequest?: number
  /** 오른쪽 아래 [+] [−] 버튼. 카카오맵에서만 누를 수 있다 */
  zoomControl?: boolean
  children?: ReactNode
  className?: string
}

export function GeoMap(props: GeoMapProps) {
  return env.kakaoMapAppKey ? (
    <KakaoGeoMap {...props} appkey={env.kakaoMapAppKey} />
  ) : (
    <StaticGeoMap {...props} />
  )
}

function StaticGeoMap({
  fit,
  river,
  road,
  onBoundsChange,
  zoomControl,
  children,
  className,
}: GeoMapProps) {
  const fitKey = fitKeyOf(fit)
  const bounds = useMemo(() => boundsOf(fit), [fitKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const value = useMemo<GeoContext>(() => {
    const project = projector(bounds)
    // 위도 1도 ≈ 111km. 세로 비율로 반경을 잰다
    const metersToPercent = (m: number) =>
      (m / 111_000 / (bounds.neLat - bounds.swLat)) * (100 - 28)
    return { mode: 'static', project, metersToPercent }
  }, [bounds])

  useEffect(() => {
    // 화면에 보이는 범위는 여백(14%)까지다
    const lat = ((bounds.neLat - bounds.swLat) * 14) / 72
    const lng = ((bounds.neLng - bounds.swLng) * 14) / 72
    onBoundsChange?.({
      swLat: bounds.swLat - lat,
      swLng: bounds.swLng - lng,
      neLat: bounds.neLat + lat,
      neLng: bounds.neLng + lng,
    })
  }, [bounds]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Ctx.Provider value={value}>
      <MapCanvas river={river} road={road} className={className}>
        {children}
      </MapCanvas>
      {/* 정적 바탕은 확대할 수 없다 */}
      {zoomControl && <ZoomControl />}
    </Ctx.Provider>
  )
}

function KakaoGeoMap({
  appkey,
  fit,
  onBoundsChange,
  initialView,
  onViewChange,
  focus,
  focusClearance = 0,
  zoomRequest = 0,
  zoomControl,
  children,
  className,
  ...rest
}: GeoMapProps & { appkey: string }) {
  const [loading, error] = useKakaoLoader({ appkey, libraries: [] })
  const [map, setMap] = useState<kakao.maps.Map>()
  const fitKey = fitKeyOf(fit)
  // onIdle(이벤트)에서 지금 맞춘 점들을 읽으려고 둔다
  const fitKeyRef = useRef(fitKey)
  useEffect(() => {
    fitKeyRef.current = fitKey
  }, [fitKey])
  // 되돌릴 화면과 처음 중심·확대는 처음 그릴 때 한 번만 정한다.
  // 바뀔 때마다 Map에 넘기면 사용자가 옮긴 화면을 되돌려 버린다
  const [start] = useState(() => {
    const restore = initialView?.fitKey === fitKey ? initialView : undefined
    return { restore, center: restore ?? fit[0] ?? DEFAULT_CENTER, level: restore?.level ?? 6 }
  })
  const restored = useRef(false)
  // 사용자가 화면을 잡았는지(끌기·확대, 목록·마커에서 고르기, 되돌린 화면). 잡았으면 목록이 뒤에
  // 더 붙을 때(다음 페이지) 다시 맞추지 않는다. 목록 자체가 바뀌면 다시 맞추고 놓는다
  const held = useRef(false)
  // 우리가 맞추는 중에 생긴 확대는 사용자가 한 것이 아니다
  const fitting = useRef(false)
  const lastFit = useRef('')
  const [level, setLevel] = useState(start.level)

  // 점이 바뀌면 다시 맞춘다. 되돌릴 화면이 있으면 처음에는 그 화면을 쓴다
  useEffect(() => {
    if (!map || fit.length === 0) return
    const appended = lastFit.current !== '' && fitKey.startsWith(`${lastFit.current}|`)
    lastFit.current = fitKey
    if (start.restore && !restored.current) {
      restored.current = true
      held.current = true
      map.setLevel(start.restore.level)
      map.setCenter(new kakao.maps.LatLng(start.restore.lat, start.restore.lng))
      return
    }
    if (appended && held.current) return
    held.current = false
    fitting.current = true
    const before = map.getLevel()
    const b = new kakao.maps.LatLngBounds()
    fit.forEach((p) => b.extend(new kakao.maps.LatLng(p.lat, p.lng)))
    map.setBounds(b, 60, 60, 60, 60)
    // 확대 수준이 그대로면 확대 이벤트가 오지 않아 표시가 풀리지 않는다. 바로 푼다
    if (map.getLevel() === before) fitting.current = false
  }, [map, fitKey]) // eslint-disable-line react-hooks/exhaustive-deps

  // 고른 점으로 화면을 옮긴다. 처음 그릴 때(되돌린 화면)는 옮기지 않는다
  // - 목록에서 고르면(zoomRequest) 그 점으로 확대해 가운데 둔다
  // - 지도에서 고르면 카드가 잘릴 때만 그만큼 옮긴다
  // 옮기지 않았더라도 고르면 사용자가 지금 화면을 보고 있는 것으로 친다(held). 카드를 보는 중에
  // 다음 페이지가 붙어 지도가 전체로 바뀌지 않게 한다
  const focusKey = focus ? `${focus.lat},${focus.lng}` : ''
  const lastFocus = useRef({ key: focusKey, zoom: zoomRequest })
  useEffect(() => {
    const last = lastFocus.current
    if (!map || !focus || (last.key === focusKey && last.zoom === zoomRequest)) return
    lastFocus.current = { key: focusKey, zoom: zoomRequest }
    const point = new kakao.maps.LatLng(focus.lat, focus.lng)
    const top = focusClearance + FOCUS_MARGIN.top
    held.current = true
    if (last.zoom !== zoomRequest) {
      map.setLevel(Math.min(map.getLevel(), FOCUS_LEVEL))
      map.setCenter(point)
      // 가운데에 두면 카드가 위로 잘리는 낮은 창에서는 점을 그만큼 아래로 내린다
      const below = top - map.getNode().clientHeight / 2
      if (below > 0) map.panBy(0, -below)
      return
    }
    const pt = map.getProjection().containerPointFromCoords(point)
    const width = map.getNode().clientWidth
    const side = FOCUS_MARGIN.side
    const dx = pt.x < side ? pt.x - side : pt.x > width - side ? pt.x - (width - side) : 0
    const dy = pt.y < top ? pt.y - top : 0
    if (dx || dy) map.panBy(dx, dy)
  }, [map, focusKey, zoomRequest]) // eslint-disable-line react-hooks/exhaustive-deps

  if (error) {
    return (
      <div className={cn('absolute inset-0', className)}>
        <StaticGeoMap fit={fit} onBoundsChange={onBoundsChange} zoomControl={zoomControl} {...rest}>
          {children}
        </StaticGeoMap>
        <p
          role="status"
          className="absolute top-4 left-4 z-30 rounded-lg bg-white px-3 py-2 text-[13px] text-sub shadow-[0_2px_8px_rgba(30,36,32,.12)]"
        >
          지도를 불러오지 못했어요. 새로고침하면 다시 시도해요
        </p>
      </div>
    )
  }
  if (loading) return <div className={cn('absolute inset-0 bg-map', className)} aria-busy />

  const zoomBy = (delta: number) => {
    if (!map) return
    held.current = true
    map.setLevel(map.getLevel() + delta, { animate: { duration: 200 } })
  }

  return (
    <Ctx.Provider value={{ mode: 'kakao' }}>
      <Map
        center={{ lat: start.center.lat, lng: start.center.lng }}
        level={start.level}
        className={cn('absolute! inset-0 size-full', className)}
        onCreate={setMap}
        onDragStart={() => {
          held.current = true
        }}
        onZoomStart={() => {
          if (!fitting.current) held.current = true
        }}
        onZoomChanged={(m) => {
          // 맞추며 생긴 확대가 끝났다. 이후 확대는 사용자 것이다
          fitting.current = false
          setLevel(m.getLevel())
        }}
        onIdle={(m) => {
          fitting.current = false
          const b = m.getBounds()
          const sw = b.getSouthWest()
          const ne = b.getNorthEast()
          onBoundsChange?.({
            swLat: sw.getLat(),
            swLng: sw.getLng(),
            neLat: ne.getLat(),
            neLng: ne.getLng(),
          })
          const c = m.getCenter()
          onViewChange?.({
            lat: c.getLat(),
            lng: c.getLng(),
            level: m.getLevel(),
            fitKey: fitKeyRef.current,
          })
        }}
      >
        {children}
      </Map>
      {zoomControl && (
        <ZoomControl
          onZoomIn={level > MIN_LEVEL ? () => zoomBy(-1) : undefined}
          onZoomOut={level < MAX_LEVEL ? () => zoomBy(1) : undefined}
        />
      )}
    </Ctx.Provider>
  )
}

/** 지도 위 좌표에 요소를 놓는다. anchor가 bottom이면 아래 끝이 좌표에 닿는다 */
export function GeoPin({
  position,
  anchor = 'center',
  z,
  className,
  children,
}: {
  position: LatLng
  anchor?: 'center' | 'bottom'
  z?: number
  className?: string
  children: ReactNode
}) {
  const geo = useGeo()
  if (geo.mode === 'static') {
    return (
      <MapPin point={geo.project(position)} anchor={anchor} z={z} className={className}>
        {children}
      </MapPin>
    )
  }
  return (
    <CustomOverlayMap
      position={position}
      yAnchor={anchor === 'bottom' ? 1 : 0.5}
      zIndex={z}
      clickable
    >
      <div className={className}>{children}</div>
    </CustomOverlayMap>
  )
}

const KAKAO_LINE: Record<RouteMode, { weight: number; style: kakao.maps.StrokeStyles }> = {
  walk: { weight: 3, style: 'shortdot' },
  transit: { weight: 4, style: 'solid' },
  taxi: { weight: 7, style: 'solid' },
  temp: { weight: 3, style: 'shortdash' },
  progress: { weight: 3, style: 'shortdash' },
}

/** 경로 선. 도보 점선, 대중교통 실선, 택시 굵은 실선, 임시 직선 회색 점선 (디자인 00) */
export function GeoLine({
  path,
  mode,
  color,
  opacity,
}: {
  path: LatLng[]
  mode: RouteMode
  color: string
  opacity?: number
}) {
  const geo = useGeo()
  if (path.length < 2) return null
  if (geo.mode === 'static') {
    return (
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 size-full"
        aria-hidden
      >
        <RouteLine points={path.map(geo.project)} mode={mode} color={color} opacity={opacity} />
      </svg>
    )
  }
  const s = KAKAO_LINE[mode]
  return (
    <Polyline
      path={path}
      strokeWeight={s.weight}
      strokeStyle={s.style}
      strokeColor={mode === 'temp' ? '#8A918B' : color}
      strokeOpacity={opacity ?? 0.9}
    />
  )
}

/** 반경 원 (상세의 도보 15분) */
export function GeoCircle({ center, radius }: { center: LatLng; radius: number }) {
  const geo = useGeo()
  if (geo.mode === 'static') {
    const c = geo.project(center)
    const r = geo.metersToPercent(radius)
    return (
      <span
        aria-hidden
        className="pointer-events-none absolute rounded-full border-[1.5px] border-dashed border-sky bg-sky/8"
        style={{
          left: `${c.x}%`,
          top: `${c.y}%`,
          width: `${r * 2}%`,
          aspectRatio: '1',
          transform: 'translate(-50%, -50%)',
        }}
      />
    )
  }
  return (
    <Circle
      center={center}
      radius={radius}
      strokeWeight={1.5}
      strokeColor="#1E9DEB"
      strokeStyle="dash"
      fillColor="#1E9DEB"
      fillOpacity={0.08}
    />
  )
}
