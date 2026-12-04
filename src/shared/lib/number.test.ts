import { compactCount, distanceLabel } from './number'

describe('숫자 표시', () => {
  it('천 단위는 k로 줄인다', () => {
    expect(compactCount(980)).toBe('980')
    expect(compactCount(1234)).toBe('1.2k')
    expect(compactCount(2000)).toBe('2k')
  })
  it('거리는 1km부터 km', () => {
    expect(distanceLabel(450)).toBe('450m')
    expect(distanceLabel(1240)).toBe('1.2km')
  })
})
