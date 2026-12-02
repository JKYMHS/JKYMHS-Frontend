import { decodePolyline, encodePolyline } from './polyline'

describe('encoded polyline', () => {
  it('구글 예시 문자열을 풀어낸다', () => {
    expect(decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@')).toEqual([
      { lat: 38.5, lng: -120.2 },
      { lat: 40.7, lng: -120.95 },
      { lat: 43.252, lng: -126.453 },
    ])
  })

  it('인코딩한 값을 다시 풀면 같은 좌표다 (정밀도 5)', () => {
    const points = [
      { lat: 37.5796, lng: 126.977 },
      { lat: 37.5826, lng: 126.983 },
    ]
    expect(decodePolyline(encodePolyline(points))).toEqual(points)
  })

  it('빈 문자열은 빈 배열이다', () => {
    expect(decodePolyline('')).toEqual([])
  })
})
