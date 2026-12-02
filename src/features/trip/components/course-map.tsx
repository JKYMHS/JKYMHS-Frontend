import type { ReactNode } from 'react'
import { dayColor } from '@/shared/config/day-colors'
import { GeoLine, GeoMap, NumberMarker, type LatLng, type RouteMode } from '@/shared/map'

export type DayRoute = {
  day: number
  /** 번호 순 장소 좌표 */
  stops: LatLng[]
  /** 구간 선. 없으면 장소 사이를 직선으로 잇는다 */
  segments?: { path: LatLng[]; mode: RouteMode }[]
}

/** 코스 지도: 일차 색 번호 마커와 이동 수단 선. 보고 있지 않은 일차는 흐리게 (디자인 09, 11-1, 11-2) */
export function CourseMap({
  routes,
  activeDay,
  focus,
  dimOthers = true,
  children,
}: {
  routes: DayRoute[]
  activeDay?: number
  /** 강조할 마커 (일차, 번호) */
  focus?: { day: number; n: number }
  dimOthers?: boolean
  children?: ReactNode
}) {
  const faded = (day: number) => dimOthers && activeDay !== undefined && day !== activeDay
  // 보고 있는 일차가 있으면 그 일차에 맞춘다
  const fitRoutes = routes.filter((r) => activeDay === undefined || r.day === activeDay)
  const fit = (fitRoutes.length ? fitRoutes : routes).flatMap((r) => r.stops)
  return (
    <GeoMap fit={fit}>
      {routes.map((r) =>
        (
          r.segments ??
          r.stops.slice(1).map((p, i) => ({ path: [r.stops[i], p], mode: 'transit' as RouteMode }))
        ).map((seg, i) => (
          <GeoLine
            key={`${r.day}-line-${i}`}
            path={seg.path}
            mode={seg.mode}
            color={dayColor(r.day)}
            opacity={faded(r.day) ? 0.35 : undefined}
          />
        )),
      )}
      {routes.map((r) =>
        r.stops.map((p, i) => {
          const focused = focus?.day === r.day && focus.n === i + 1
          return (
            <NumberMarker
              key={`${r.day}-${i}`}
              position={p}
              n={i + 1}
              color={dayColor(r.day)}
              size={focused ? 36 : faded(r.day) ? 26 : 30}
              ring={focused ? 'rgba(226,85,45,.22)' : undefined}
              opacity={faded(r.day) ? 0.45 : undefined}
            />
          )
        }),
      )}
      {children}
    </GeoMap>
  )
}
