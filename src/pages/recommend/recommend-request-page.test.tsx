import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRecommendDraftStore, type RecommendDraft } from '@/features/recommend'
import { db } from '@/mocks/db/state'
import { renderRoute } from '@/test/render-route'

/** 1~4단계를 채운 입력값 (서울 중구·종로구, 1박 2일, 서울역, 친구) */
const READY: Partial<RecommendDraft> = {
  regionId: 1,
  districtIds: [11, 12],
  start: '2026-10-24',
  end: '2026-10-25',
  startTime: '10:00',
  origin: { name: '서울역', address: '서울 용산구 한강대로 405', lat: 37.5547, lng: 126.9707 },
  companion: 'friends',
}
const seed = (patch: Partial<RecommendDraft> = {}) =>
  useRecommendDraftStore.getState().reset({ ...READY, ...patch })

/** 목업 콘텐츠 id 12개 (축제 6 + 관광지 6) */
const PLACE_IDS = [1, 2, 3, 4, 5, 6, 101, 102, 103, 104, 105, 107]

const lastRequest = () => [...db.recommendations.values()].at(-1)!.body

describe('추천 요청 5단계 (07) · FUNC-003-01 · RECOMMEND_QUOTA, RECOMMEND_REQUEST', () => {
  it('지역을 골라야 다음으로 가고, 고른 값을 트레이에 모은다', async () => {
    const { router } = renderRoute('/recommend?step=1')
    expect(await screen.findByRole('heading', { name: '어디로 갈까요?' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '다음' })).toBeDisabled()
    await userEvent.click(await screen.findByRole('radio', { name: /서울/ }))
    await userEvent.click(screen.getByRole('button', { name: '중구' }))
    await userEvent.click(screen.getByRole('button', { name: '다음' }))
    expect(screen.getByRole('heading', { name: '언제 떠나세요?' })).toBeInTheDocument()
    expect(router.state.location.search).toBe('?step=2')
    expect(screen.getByText('서울 · 중구')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '이전' }))
    expect(screen.getByRole('heading', { name: '어디로 갈까요?' })).toBeInTheDocument()
    expect(useRecommendDraftStore.getState().draft).toMatchObject({
      regionId: 1,
      districtIds: [11],
    })
  })

  it('오는 날을 고르기 전에는 다음으로 갈 수 없다', async () => {
    seed({ start: undefined, end: undefined })
    renderRoute('/recommend?step=2')
    await userEvent.click(await screen.findByRole('gridcell', { name: /^28/ }))
    expect(screen.getByRole('button', { name: '다음' })).toBeDisabled()
    await userEvent.click(screen.getByRole('gridcell', { name: /^30/ }))
    expect(screen.getByRole('button', { name: '다음' })).toBeEnabled()
  })

  it('지역 검색으로 시·도와 구·군을 거르고, +17로 나머지 구를 펼친다', async () => {
    seed()
    renderRoute('/recommend?step=1')
    await userEvent.click(await screen.findByRole('button', { name: '구·군 17개 더 보기' }))
    expect(screen.getByRole('button', { name: '은평구' })).toBeInTheDocument()
    await userEvent.type(screen.getByRole('textbox', { name: '지역 이름으로 찾기' }), '서초')
    expect(screen.getByRole('button', { name: '서초구' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '은평구' })).not.toBeInTheDocument()
  })

  it('출발지를 검색해 고른다 (PLACE_SEARCH)', async () => {
    seed({ origin: undefined })
    renderRoute('/recommend?step=3')
    await userEvent.type(await screen.findByRole('textbox', { name: '출발지 검색' }), '용산')
    await userEvent.click(await screen.findByRole('option', { name: /용산역/ }))
    expect(useRecommendDraftStore.getState().draft.origin).toMatchObject({
      name: '용산역',
      lat: 37.5298,
    })
  })

  it('위치 동의가 있으면 현재 위치를 주소로 바꿔 출발지로 고른다 (PLACE_REVERSE_GEOCODE)', async () => {
    const getCurrentPosition = vi.fn((ok: PositionCallback) =>
      ok({ coords: { latitude: 37.56, longitude: 126.97 } } as GeolocationPosition),
    )
    vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition } })
    seed({ origin: undefined })
    renderRoute('/recommend?step=3')
    await userEvent.click(await screen.findByRole('button', { name: /현재 위치 사용하기/ }))
    const option = await screen.findByRole('option', { name: /서울 중구 세종대로 110/ })
    expect(option).toHaveAttribute('aria-selected', 'true')
    vi.unstubAllGlobals()
  })

  it('위치 동의가 없으면 먼저 묻고, 동의를 저장한다 (MEMBER_CONSENT_UPDATE)', async () => {
    db.consents.LOCATION = false
    const getCurrentPosition = vi.fn((_: PositionCallback, fail: PositionErrorCallback) =>
      fail({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError),
    )
    vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition } })
    renderRoute('/recommend?step=3')
    await userEvent.click(await screen.findByRole('button', { name: /현재 위치 사용하기/ }))
    await userEvent.click(await screen.findByRole('button', { name: '동의하고 사용하기' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('위치 권한이 꺼져 있어요')
    expect(db.consents.LOCATION).toBe(true)
    vi.unstubAllGlobals()
  })

  it('아이 동반이면 아이 나이를 골라야 다음으로 간다', async () => {
    seed({ companion: undefined })
    renderRoute('/recommend?step=4')
    await userEvent.click(await screen.findByRole('radio', { name: /아이 동반/ }))
    expect(screen.getByRole('button', { name: '다음' })).toBeDisabled()
    await userEvent.click(screen.getByRole('radio', { name: '초등학생' }))
    expect(screen.getByRole('button', { name: '다음' })).toBeEnabled()
  })

  it('꼭 포함할 장소를 이름으로 찾아 담는다', async () => {
    seed()
    renderRoute('/recommend?step=5')
    await userEvent.type(await screen.findByRole('textbox', { name: '장소 이름으로 추가' }), '남산')
    expect(screen.getByText('검색 결과')).toBeInTheDocument()
    await userEvent.click(await screen.findByRole('checkbox', { name: '남산서울타워 담기' }))
    expect(await screen.findByRole('button', { name: '남산서울타워 빼기' })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: '장소 이름으로 추가' })).toHaveValue('')
  })

  it('꼭 포함할 장소는 10곳까지만 담기고, 넘기려 하면 안내한다 (PRD 8.1)', async () => {
    seed({ mustVisitIds: PLACE_IDS.slice(0, 10) })
    renderRoute('/recommend?step=5')
    expect(await screen.findByText('10/10')).toBeInTheDocument()
    await userEvent.type(screen.getByRole('textbox', { name: '장소 이름으로 추가' }), '서울숲')
    await userEvent.click(await screen.findByRole('checkbox', { name: '서울숲 담기' }))
    expect(screen.getByRole('alert')).toHaveTextContent('꼭 포함할 장소는 10개를 넘을 수 없어요')
    expect(screen.getByText('10/10')).toBeInTheDocument()

    // 하나 빼서 자리가 나면 안내가 사라지고 담을 수 있다
    await userEvent.click(await screen.findByRole('button', { name: '정동야행 빼기' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('checkbox', { name: '서울숲 담기' }))
    expect(await screen.findByRole('button', { name: '서울숲 빼기' })).toBeInTheDocument()
  })

  it('비교·상세에서 넘어오면 그 장소들로 채우고, 지워진 곳은 뺀다', async () => {
    seed()
    renderRoute('/recommend?step=5', { mustVisitIds: [101, 4, 9999] })
    expect(await screen.findByText('최대 10곳', { exact: false })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: '경복궁 빼기' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '이태원지구촌축제 빼기' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('2/10')).toBeInTheDocument())
  })

  it('여행 기간에 열리지 않는 축제는 경고한다', async () => {
    seed({ mustVisitIds: [6] })
    renderRoute('/recommend?step=5')
    expect(await screen.findByText('여행 기간에 열리지 않아요 (11.01 – 11.17)')).toBeInTheDocument()
  })

  it('남은 하루 추천 횟수를 보여 준다', async () => {
    seed()
    renderRoute('/recommend?step=5')
    expect(await screen.findByText('7/10')).toBeInTheDocument()
  })
})

describe('추천 요청 보내기 · 일정 용량 초과 확인 (PRD 003-01)', () => {
  it('용량 안이면 모달 없이 바로 요청하고 생성 중 화면으로 간다', async () => {
    seed({ mustVisitIds: [3] })
    const { router } = renderRoute('/recommend?step=5')
    await userEvent.click(await screen.findByRole('button', { name: '코스 추천받기' }))
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/recommend\/\d+$/))
    expect(lastRequest()).toMatchObject({
      regionId: 1,
      districtIds: [11, 12],
      companion: 'friends',
      requiredContentIds: [3],
    })
    expect(lastRequest().allowOverPace).toBeUndefined()
  })

  it('용량을 넘으면 [코스 추천받기]에서 확인 모달을 띄운다', async () => {
    db.preferences!.pace = 'relaxed' // 1박 2일 × 3곳 = 6곳
    seed({ mustVisitIds: PLACE_IDS.slice(0, 7) })
    const { router } = renderRoute('/recommend?step=5')
    await screen.findByRole('button', { name: '정동야행 빼기' })
    await userEvent.click(screen.getByRole('button', { name: '코스 추천받기' }))
    const dialog = await screen.findByRole('dialog', { name: '다음 날로 넘길까요?' })
    expect(dialog).toHaveTextContent(
      '고른 장소 7곳이 1박 2일에 담기에는 많아요. 하루를 늘리면 여유 있게 나눠 드려요.',
    )
    expect(within(dialog).getByRole('button', { name: '하루 늘리기' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/recommend')
  })

  it('[하루 늘리기]는 종료일을 하루 늘려 요청한다', async () => {
    db.preferences!.pace = 'relaxed'
    seed({ mustVisitIds: PLACE_IDS.slice(0, 7) })
    const { router } = renderRoute('/recommend?step=5')
    await screen.findByRole('button', { name: '정동야행 빼기' })
    await userEvent.click(screen.getByRole('button', { name: '코스 추천받기' }))
    await userEvent.click(await screen.findByRole('button', { name: '하루 늘리기' }))
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/recommend\/\d+$/))
    expect(lastRequest()).toMatchObject({ endDate: '2026-10-26' })
    expect(lastRequest().allowOverPace).toBeUndefined()
  })

  it('하루 늘려도 넘으면 늘어난 기간으로 다시 묻는다', async () => {
    db.preferences!.pace = 'relaxed' // 2박 3일이어도 9곳
    seed({ mustVisitIds: PLACE_IDS.slice(0, 10) })
    renderRoute('/recommend?step=5')
    await screen.findByRole('button', { name: '정동야행 빼기' })
    await userEvent.click(screen.getByRole('button', { name: '코스 추천받기' }))
    await userEvent.click(await screen.findByRole('button', { name: '하루 늘리기' }))
    expect(screen.getByRole('dialog')).toHaveTextContent(
      '고른 장소 10곳이 2박 3일에 담기에는 많아요',
    )
  })

  it('[이대로 짜기]는 기간을 그대로 두고 allowOverPace: true로 요청한다', async () => {
    db.preferences!.pace = 'relaxed'
    seed({ mustVisitIds: PLACE_IDS.slice(0, 7) })
    const { router } = renderRoute('/recommend?step=5')
    await screen.findByRole('button', { name: '정동야행 빼기' })
    await userEvent.click(screen.getByRole('button', { name: '코스 추천받기' }))
    await userEvent.click(await screen.findByRole('button', { name: '이대로 짜기' }))
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/recommend\/\d+$/))
    expect(lastRequest()).toMatchObject({ endDate: '2026-10-25', allowOverPace: true })
  })

  it('FE 계산은 통과해도 서버가 용량 초과(아이 동반 보정)로 거절하면 같은 모달을 띄운다 (PACE_CAPACITY_EXCEEDED)', async () => {
    // 알차게 하루 5곳이지만 아이 동반이면 서버는 4곳으로 본다: 1박 2일 × 4 = 8곳
    seed({ companion: 'kids', childAgeGroup: 'ELEMENTARY', mustVisitIds: PLACE_IDS.slice(0, 9) })
    const { router } = renderRoute('/recommend?step=5')
    await screen.findByRole('button', { name: '정동야행 빼기' })
    const before = db.recommendations.size
    await userEvent.click(screen.getByRole('button', { name: '코스 추천받기' }))
    expect(await screen.findByRole('dialog', { name: '다음 날로 넘길까요?' })).toBeInTheDocument()
    expect(db.recommendations.size).toBe(before)

    await userEvent.click(screen.getByRole('button', { name: '이대로 짜기' }))
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/recommend\/\d+$/))
    expect(lastRequest()).toMatchObject({ allowOverPace: true })
  })

  it('서버가 거절한 뒤 [하루 늘리기]는 늘어난 기간으로 다시 요청한다', async () => {
    seed({ companion: 'kids', childAgeGroup: 'ELEMENTARY', mustVisitIds: PLACE_IDS.slice(0, 9) })
    const { router } = renderRoute('/recommend?step=5')
    await screen.findByRole('button', { name: '정동야행 빼기' })
    await userEvent.click(screen.getByRole('button', { name: '코스 추천받기' }))
    await userEvent.click(await screen.findByRole('button', { name: '하루 늘리기' }))
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/recommend\/\d+$/))
    expect(lastRequest()).toMatchObject({ endDate: '2026-10-26' })
  })

  it('하루 횟수를 다 썼으면 서버 안내를 보여 준다 (AI_DAILY_LIMIT_EXCEEDED)', async () => {
    db.quota.used = 9
    seed()
    renderRoute('/recommend?step=5')
    await screen.findByText('1/10')
    db.quota.used = 10
    await userEvent.click(screen.getByRole('button', { name: '코스 추천받기' }))
    expect(await screen.findByRole('status')).toHaveTextContent(
      '오늘 추천 횟수(10회)를 모두 사용했습니다.',
    )
  })
})
