import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect, type ReactNode } from 'react'
import type { MapView } from './geo-map'

// 테스트 설정이 지도 모듈을 먼저 불러 두므로, 가짜 SDK가 적용되게 새로 불러온다
let GeoMap: typeof import('./geo-map').GeoMap
let env: typeof import('@/shared/config/env').env

// 카카오맵 SDK 대신 쓰는 가짜 지도. 화면 맞춤·중심·확대 호출만 기록한다
const fake = vi.hoisted(() => ({
  setBounds: vi.fn(),
  setCenter: vi.fn(),
  setLevel: vi.fn(),
  panBy: vi.fn(),
  /** 화면 좌표로 바꾼 결과 */
  point: { x: 400, y: 400 },
  level: 4,
  height: 800,
  idle: undefined as undefined | (() => void),
  /** 사용자가 지도를 끌기 시작함 */
  dragStart: undefined as undefined | (() => void),
  /** 확대 수준이 바뀌기 시작함·바뀜 (맞춤이든 사용자든) */
  zoomStart: undefined as undefined | (() => void),
  zoomChanged: undefined as undefined | (() => void),
}))

vi.mock('react-kakao-maps-sdk', () => {
  const map = {
    setBounds: fake.setBounds,
    setCenter: fake.setCenter,
    setLevel: fake.setLevel,
    panBy: fake.panBy,
    getNode: () => ({ clientWidth: 800, clientHeight: fake.height }),
    getProjection: () => ({ containerPointFromCoords: () => fake.point }),
    getLevel: () => fake.level,
    getCenter: () => ({ getLat: () => 37.5, getLng: () => 127 }),
    getBounds: () => ({
      getSouthWest: () => ({ getLat: () => 37.4, getLng: () => 126.9 }),
      getNorthEast: () => ({ getLat: () => 37.6, getLng: () => 127.1 }),
    }),
  }
  return {
    useKakaoLoader: () => [false, undefined],
    Map: ({
      onCreate,
      onIdle,
      onDragStart,
      onZoomStart,
      onZoomChanged,
      children,
    }: {
      onCreate: (m: typeof map) => void
      onIdle: (m: typeof map) => void
      onDragStart: (m: typeof map) => void
      onZoomStart: (m: typeof map) => void
      onZoomChanged: (m: typeof map) => void
      children: ReactNode
    }) => {
      useEffect(() => onCreate(map), []) // eslint-disable-line react-hooks/exhaustive-deps
      fake.idle = () => onIdle(map)
      fake.dragStart = () => onDragStart(map)
      fake.zoomStart = () => onZoomStart(map)
      fake.zoomChanged = () => onZoomChanged(map)
      return <div data-testid="kakao-map">{children}</div>
    },
    CustomOverlayMap: () => null,
    Polyline: () => null,
    Circle: () => null,
  }
})

beforeAll(async () => {
  vi.resetModules()
  env = (await import('@/shared/config/env')).env
  // 키가 있어야 카카오맵 모드로 그린다
  env.kakaoMapAppKey = 'test-key'
  GeoMap = (await import('./geo-map')).GeoMap
  class LatLng {
    lat: number
    lng: number
    constructor(lat: number, lng: number) {
      this.lat = lat
      this.lng = lng
    }
  }
  class LatLngBounds {
    extend() {}
  }
  vi.stubGlobal('kakao', { maps: { LatLng, LatLngBounds } })
})
afterAll(() => {
  env.kakaoMapAppKey = ''
  vi.unstubAllGlobals()
})
beforeEach(() => {
  fake.setBounds.mockClear()
  fake.setCenter.mockClear()
  fake.setLevel.mockClear()
  fake.panBy.mockClear()
  fake.point = { x: 400, y: 400 }
  fake.level = 4
  fake.height = 800
})

const fit = [
  { lat: 37.56, lng: 126.97 },
  { lat: 37.58, lng: 126.99 },
]
const fitKey = '37.56,126.97|37.58,126.99'

describe('지도 화면 되돌리기 (카카오맵)', () => {
  it('되돌릴 화면이 없으면 점들이 다 보이게 맞춘다', () => {
    render(<GeoMap fit={fit} />)
    expect(fake.setBounds).toHaveBeenCalledTimes(1)
    expect(fake.setLevel).not.toHaveBeenCalled()
  })

  it('같은 점들이면 마지막으로 보던 중심·확대로 되돌린다', () => {
    const view: MapView = { lat: 37.57, lng: 126.98, level: 3, fitKey }
    render(<GeoMap fit={fit} initialView={view} />)
    expect(fake.setBounds).not.toHaveBeenCalled()
    expect(fake.setLevel).toHaveBeenCalledWith(3)
    expect(fake.setCenter).toHaveBeenCalledWith(
      expect.objectContaining({ lat: 37.57, lng: 126.98 }),
    )
  })

  it('점들이 바뀌었으면 되돌리지 않고 새로 맞춘다', () => {
    const view: MapView = { lat: 37.57, lng: 126.98, level: 3, fitKey: 'other' }
    render(<GeoMap fit={fit} initialView={view} />)
    expect(fake.setBounds).toHaveBeenCalledTimes(1)
    expect(fake.setLevel).not.toHaveBeenCalled()
  })

  it('화면이 멈추면 중심·확대와 맞춘 점들을 알린다', () => {
    const onViewChange = vi.fn()
    render(<GeoMap fit={fit} onViewChange={onViewChange} />)
    fake.idle!()
    expect(onViewChange).toHaveBeenCalledWith({ lat: 37.5, lng: 127, level: 4, fitKey })
  })

  it('고른 점 위 카드가 위쪽에서 잘리면 그만큼만 지도를 옮긴다', () => {
    const { rerender } = render(<GeoMap fit={fit} focusClearance={290} />)
    fake.point = { x: 400, y: 120 }
    rerender(<GeoMap fit={fit} focus={fit[0]} focusClearance={290} />)
    // 카드 290 + 위 여백 64 = 354까지 내려야 한다
    expect(fake.panBy).toHaveBeenCalledWith(0, 120 - 354)
  })

  it('카드가 다 보이면 옮기지 않고, 옆으로 잘리면 옆으로만 옮긴다', () => {
    const { rerender } = render(<GeoMap fit={fit} focusClearance={290} />)
    rerender(<GeoMap fit={fit} focus={fit[0]} focusClearance={290} />)
    expect(fake.panBy).not.toHaveBeenCalled()
    fake.point = { x: 760, y: 500 }
    rerender(<GeoMap fit={fit} focus={fit[1]} focusClearance={290} />)
    expect(fake.panBy).toHaveBeenCalledWith(760 - 650, 0)
  })

  it('처음부터 골라져 있으면(돌아온 화면) 옮기지 않는다', () => {
    fake.point = { x: 400, y: 120 }
    render(<GeoMap fit={fit} focus={fit[0]} focusClearance={290} />)
    expect(fake.panBy).not.toHaveBeenCalled()
  })

  describe('목록에서 고르면 그 곳으로 확대', () => {
    it('멀리 보고 있으면 확대 수준 4로 당겨 가운데 둔다', () => {
      fake.level = 8
      const { rerender } = render(<GeoMap fit={fit} focusClearance={290} />)
      rerender(<GeoMap fit={fit} focus={fit[0]} focusClearance={290} zoomRequest={1} />)
      expect(fake.setLevel).toHaveBeenCalledWith(4)
      expect(fake.setCenter).toHaveBeenCalledWith(expect.objectContaining(fit[0]))
      expect(fake.panBy).not.toHaveBeenCalled()
    })

    it('이미 더 가까이 보고 있으면 확대 수준은 그대로 두고 가운데로만 옮긴다', () => {
      fake.level = 2
      const { rerender } = render(<GeoMap fit={fit} />)
      rerender(<GeoMap fit={fit} focus={fit[0]} zoomRequest={1} />)
      expect(fake.setLevel).toHaveBeenCalledWith(2)
      expect(fake.setCenter).toHaveBeenCalledWith(expect.objectContaining(fit[0]))
    })

    it('같은 곳을 다시 골라도 다시 확대하고, 낮은 창이면 카드 자리만큼 점을 내린다', () => {
      fake.height = 500
      const { rerender } = render(
        <GeoMap fit={fit} focus={fit[0]} focusClearance={290} zoomRequest={1} />,
      )
      expect(fake.setCenter).not.toHaveBeenCalled()
      rerender(<GeoMap fit={fit} focus={fit[0]} focusClearance={290} zoomRequest={2} />)
      expect(fake.setCenter).toHaveBeenCalledTimes(1)
      // 카드 290 + 위 여백 64 = 354, 창 가운데 250 → 104만큼 내린다
      expect(fake.panBy).toHaveBeenCalledWith(0, -104)
    })
  })

  describe('다음 페이지가 붙을 때', () => {
    const more = [...fit, { lat: 35.1, lng: 129.1 }]

    it('사용자가 손대지 않았으면 늘어난 점까지 다시 맞춘다', () => {
      const { rerender } = render(<GeoMap fit={fit} />)
      rerender(<GeoMap fit={more} />)
      expect(fake.setBounds).toHaveBeenCalledTimes(2)
    })

    it('맞추는 중에 생긴 확대는 사용자가 한 것으로 치지 않는다', () => {
      // 맞추며 확대 수준이 바뀌고, 확대 이벤트는 뒤에 온다
      fake.setBounds.mockImplementationOnce(() => {
        fake.level = 7
      })
      const { rerender } = render(<GeoMap fit={fit} />)
      act(() => fake.zoomStart!())
      rerender(<GeoMap fit={more} />)
      expect(fake.setBounds).toHaveBeenCalledTimes(2)
    })

    it.each([
      ['끌어서 옮겼으면', () => fake.dragStart!()],
      [
        '휠로 확대했으면',
        () => {
          fake.idle!()
          fake.zoomStart!()
        },
      ],
    ])('%s 보던 화면을 그대로 둔다', (_, touch) => {
      const { rerender } = render(<GeoMap fit={fit} />)
      act(touch)
      rerender(<GeoMap fit={more} />)
      expect(fake.setBounds).toHaveBeenCalledTimes(1)
    })

    it('맞춰도 확대 수준이 그대로였으면 바로 다음 휠 확대를 사용자 것으로 친다', () => {
      // 확대 수준이 바뀌지 않아 확대·멈춤 이벤트가 오지 않은 경우
      const { rerender } = render(<GeoMap fit={fit} />)
      act(() => fake.zoomStart!())
      rerender(<GeoMap fit={more} />)
      expect(fake.setBounds).toHaveBeenCalledTimes(1)
    })

    it('마커를 고르기만 해도(옮기지 않아도) 보던 화면을 그대로 둔다', () => {
      const { rerender } = render(<GeoMap fit={fit} focusClearance={290} />)
      rerender(<GeoMap fit={fit} focus={fit[0]} focusClearance={290} />)
      expect(fake.panBy).not.toHaveBeenCalled()
      rerender(<GeoMap fit={more} focus={fit[0]} focusClearance={290} />)
      expect(fake.setBounds).toHaveBeenCalledTimes(1)
    })

    it('목록에서 골라 확대했거나 되돌린 화면이면 그대로 둔다', () => {
      const a = render(<GeoMap fit={fit} />)
      a.rerender(<GeoMap fit={fit} focus={fit[0]} zoomRequest={1} />)
      a.rerender(<GeoMap fit={more} focus={fit[0]} zoomRequest={1} />)
      expect(fake.setBounds).toHaveBeenCalledTimes(1)
      a.unmount()

      fake.setBounds.mockClear()
      const view: MapView = { lat: 37.57, lng: 126.98, level: 3, fitKey }
      const b = render(<GeoMap fit={fit} initialView={view} />)
      b.rerender(<GeoMap fit={more} initialView={view} />)
      expect(fake.setBounds).not.toHaveBeenCalled()
    })

    it('조건이 바뀌어 목록 자체가 달라지면 손댔어도 다시 맞춘다', () => {
      const { rerender } = render(<GeoMap fit={fit} />)
      act(() => fake.dragStart!())
      rerender(<GeoMap fit={[{ lat: 35.1, lng: 129.1 }]} />)
      expect(fake.setBounds).toHaveBeenCalledTimes(2)
    })
  })

  describe('확대·축소 버튼', () => {
    it('누르면 확대 수준을 한 단계씩 바꾼다', async () => {
      fake.level = 6
      render(<GeoMap fit={fit} zoomControl />)
      await userEvent.click(screen.getByRole('button', { name: '확대' }))
      expect(fake.setLevel).toHaveBeenLastCalledWith(5, expect.anything())
      await userEvent.click(screen.getByRole('button', { name: '축소' }))
      expect(fake.setLevel).toHaveBeenLastCalledWith(7, expect.anything())
    })

    it('가장 가까이 보고 있으면 확대 버튼을 막는다', () => {
      fake.level = 1
      render(<GeoMap fit={fit} zoomControl />)
      act(() => fake.zoomChanged!())
      expect(screen.getByRole('button', { name: '확대' })).toBeDisabled()
      expect(screen.getByRole('button', { name: '축소' })).toBeEnabled()
    })

    it('버튼으로 확대한 뒤에는 다음 페이지가 붙어도 화면을 그대로 둔다', async () => {
      const { rerender } = render(<GeoMap fit={fit} zoomControl />)
      await userEvent.click(screen.getByRole('button', { name: '확대' }))
      rerender(<GeoMap fit={[...fit, { lat: 35.1, lng: 129.1 }]} zoomControl />)
      expect(fake.setBounds).toHaveBeenCalledTimes(1)
    })

    it('카카오맵 키가 없으면(정적 바탕) 버튼을 누를 수 없다', () => {
      env.kakaoMapAppKey = ''
      try {
        render(<GeoMap fit={fit} zoomControl />)
        expect(screen.getByRole('button', { name: '확대' })).toBeDisabled()
        expect(screen.getByRole('button', { name: '축소' })).toBeDisabled()
      } finally {
        env.kakaoMapAppKey = 'test-key'
      }
    })
  })
})
