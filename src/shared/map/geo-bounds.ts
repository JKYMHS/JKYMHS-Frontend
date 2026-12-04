import type { MapPoint } from './map-canvas'
import type { LatLng } from './polyline'

export type GeoBounds = { swLat: number; swLng: number; neLat: number; neLng: number }

/** 서울 시청 (점이 하나도 없을 때 중심) */
export const DEFAULT_CENTER: LatLng = { lat: 37.5665, lng: 126.978 }

/** 점들을 감싸는 범위. 점이 하나면 그 주변 약 1km */
export function boundsOf(points: LatLng[], minSpan = 0.01): GeoBounds {
  const list = points.length ? points : [DEFAULT_CENTER]
  let swLat = Math.min(...list.map((p) => p.lat))
  let neLat = Math.max(...list.map((p) => p.lat))
  let swLng = Math.min(...list.map((p) => p.lng))
  let neLng = Math.max(...list.map((p) => p.lng))
  if (neLat - swLat < minSpan) {
    const c = (neLat + swLat) / 2
    swLat = c - minSpan / 2
    neLat = c + minSpan / 2
  }
  if (neLng - swLng < minSpan) {
    const c = (neLng + swLng) / 2
    swLng = c - minSpan / 2
    neLng = c + minSpan / 2
  }
  return { swLat, swLng, neLat, neLng }
}

/** "swLat,swLng,neLat,neLng" (탐색 목록 bbox 파라미터) */
export function bboxParam(b: GeoBounds) {
  return [b.swLat, b.swLng, b.neLat, b.neLng].map((v) => v.toFixed(5)).join(',')
}

/** 정적 지도에서 위경도 → 화면 비율(0~100). 가장자리에 여백을 둔다 */
export function projector(bounds: GeoBounds, padding = 14) {
  const span = 100 - padding * 2
  return (p: LatLng): MapPoint => ({
    x: padding + ((p.lng - bounds.swLng) / (bounds.neLng - bounds.swLng)) * span,
    y: padding + ((bounds.neLat - p.lat) / (bounds.neLat - bounds.swLat)) * span,
  })
}
