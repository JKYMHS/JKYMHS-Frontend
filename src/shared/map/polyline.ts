/**
 * 구글 encoded polyline (정밀도 5). 백엔드 PolylineEncoder와 같은 알고리즘이다.
 * 서버는 이동 구간 선을 이 문자열로 준다 (CourseResponse.MoveItem.polyline).
 */
export type LatLng = { lat: number; lng: number }

export function decodePolyline(encoded: string): LatLng[] {
  const points: LatLng[] = []
  let index = 0
  let lat = 0
  let lng = 0
  while (index < encoded.length) {
    const deltas: number[] = []
    for (let k = 0; k < 2; k++) {
      let result = 0
      let shift = 0
      let byte: number
      do {
        byte = encoded.charCodeAt(index++) - 63
        result |= (byte & 0x1f) << shift
        shift += 5
      } while (byte >= 0x20)
      deltas.push(result & 1 ? ~(result >> 1) : result >> 1)
    }
    lat += deltas[0]
    lng += deltas[1]
    points.push({ lat: lat / 1e5, lng: lng / 1e5 })
  }
  return points
}

function encodeValue(value: number) {
  let v = value < 0 ? ~(value << 1) : value << 1
  let out = ''
  while (v >= 0x20) {
    out += String.fromCharCode((0x20 | (v & 0x1f)) + 63)
    v >>= 5
  }
  return out + String.fromCharCode(v + 63)
}

export function encodePolyline(points: LatLng[]): string {
  let prevLat = 0
  let prevLng = 0
  return points
    .map(({ lat, lng }) => {
      const la = Math.round(lat * 1e5)
      const ln = Math.round(lng * 1e5)
      const chunk = encodeValue(la - prevLat) + encodeValue(ln - prevLng)
      prevLat = la
      prevLng = ln
      return chunk
    })
    .join('')
}
