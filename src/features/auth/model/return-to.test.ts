import { loginPath, safeReturnTo } from './return-to'

describe('복귀 주소 검증 (TRD 3장)', () => {
  it('서비스 안의 경로만 허용한다', () => {
    expect(safeReturnTo('/trips/1?tab=a')).toBe('/trips/1?tab=a')
    expect(safeReturnTo('//evil.com')).toBe('/')
    expect(safeReturnTo('https://evil.com')).toBe('/')
    expect(safeReturnTo('/\\evil.com')).toBe('/')
    expect(safeReturnTo(null)).toBe('/')
  })

  it('로그인 경로에 인코딩해 붙인다', () => {
    expect(loginPath('/places/6?modal=wish')).toBe('/login?returnTo=%2Fplaces%2F6%3Fmodal%3Dwish')
  })
})
