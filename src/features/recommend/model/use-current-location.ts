import { useState } from 'react'

export type LocateStatus = 'idle' | 'locating' | 'denied' | 'unavailable'

/**
 * 현재 위치 → 주소 (FUNC-003-01 · PLACE_REVERSE_GEOCODE). 좌표는 이번 추천 요청에만 쓰고 저장하지 않는다.
 */
export function useCurrentLocation<T>(resolveAddress: (lat: number, lng: number) => Promise<T>) {
  const [status, setStatus] = useState<LocateStatus>('idle')

  const locate = () =>
    new Promise<T | undefined>((resolve) => {
      if (!('geolocation' in navigator)) {
        setStatus('unavailable')
        resolve(undefined)
        return
      }
      setStatus('locating')
      navigator.geolocation.getCurrentPosition(
        async ({ coords }) => {
          try {
            const address = await resolveAddress(coords.latitude, coords.longitude)
            setStatus('idle')
            resolve(address)
          } catch {
            setStatus('unavailable')
            resolve(undefined)
          }
        },
        (error) => {
          setStatus(error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable')
          resolve(undefined)
        },
        { timeout: 10_000, maximumAge: 60_000 },
      )
    })

  return { status, locate }
}
