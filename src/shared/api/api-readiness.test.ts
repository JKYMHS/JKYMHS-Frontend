import { isReady } from './api-readiness'
import { pollInterval } from './polling'
import { AppError } from './errors'
import { shouldRetry } from './query-client'

describe('api-readiness (TRD 7장)', () => {
  it('목업 모드에서는 합의 정책을 모두 켠다', () => {
    expect(isReady('mustVisitTen', true)).toBe(true)
    expect(isReady('fallbackNoCharge', true)).toBe(true)
  })

  it('실제 서버 모드에서는 백엔드가 반영하지 않은 정책을 끈다', () => {
    expect(isReady('mustVisitTen', false)).toBe(false)
    expect(isReady('overPace', false)).toBe(false)
    expect(isReady('fallbackNoCharge', false)).toBe(false)
    expect(isReady('signupLocationConsent', false)).toBe(false)
  })
})

describe('polling 간격 (TRD 6장)', () => {
  it('서버가 준 pollAfterMs를 쓰고, 없으면 2초', () => {
    expect(pollInterval({ pollAfterMs: 1500 })).toBe(1500)
    expect(pollInterval({})).toBe(2000)
    expect(pollInterval(undefined)).toBe(2000)
  })
})

describe('Query 재시도 (TRD 5.2)', () => {
  const error = (status: number) => new AppError({ code: 'X', status, message: '' })
  it('4xx는 재시도하지 않고 5xx·네트워크 오류는 1회', () => {
    expect(shouldRetry(0, error(404))).toBe(false)
    expect(shouldRetry(0, error(503))).toBe(true)
    expect(shouldRetry(1, error(503))).toBe(false)
    expect(shouldRetry(0, error(0))).toBe(true)
  })
})
