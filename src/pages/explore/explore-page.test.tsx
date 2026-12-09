import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { useCompareStore } from '@/features/compare'
import { db } from '@/mocks/db/state'
import { server } from '@/mocks/server'
import { renderRoute } from '@/test/render-route'

const rowNames = () =>
  within(screen.getByRole('grid', { name: '목록' }))
    .getAllByRole('row')
    .map((row) => row.querySelector('.truncate')?.textContent)

describe('탐색 홈 (04) · FUNC-002-01~03, 08 · CONTENT_LIST', () => {
  it('축제 목록을 API에서 받아 상태·D-day와 함께 보여 준다', async () => {
    renderRoute('/explore')
    const row = await screen.findByRole('row', { name: /정동야행/ })
    expect(row).toHaveTextContent('예정')
    expect(row).toHaveTextContent('D-4')
    expect(screen.getByRole('tab', { name: /축제/ })).toHaveTextContent('8')
    // 종료된 축제는 기본 목록에서 빠진다 (진행중+예정)
    expect(screen.queryByRole('row', { name: /종로 한복축제/ })).not.toBeInTheDocument()
  })

  it('비교 트레이에서 빼면 개수와 체크가 함께 바뀐다', async () => {
    useCompareStore.setState({ ids: [6, 3] })
    renderRoute('/explore')
    await waitFor(() => expect(screen.getByText('비교')).toHaveTextContent('비교 2'))
    await userEvent.click(await screen.findByRole('button', { name: '정동야행 빼기' }))
    expect(screen.getByText('비교')).toHaveTextContent('비교 1')
    expect(screen.getByRole('checkbox', { name: '정동야행 비교에 담기' })).not.toBeChecked()
    expect(useCompareStore.getState().ids).toEqual([6])
  })

  it('관광지 탭으로 바꾸면 주소와 목록이 바뀐다', async () => {
    const { router } = renderRoute('/explore')
    await userEvent.click(await screen.findByRole('tab', { name: /관광지/ }))
    expect(router.state.location.search).toBe('?tab=place')
    expect(await screen.findByText('오늘 운영')).toBeInTheDocument()
    expect(await screen.findByRole('row', { name: /경복궁/ })).toBeInTheDocument()
  })

  it('빠른 필터 칩을 고르면 주소에 남기고 그 조건으로 다시 받는다', async () => {
    const { router } = renderRoute('/explore')
    await screen.findByRole('row', { name: /정동야행/ })
    await userEvent.click(screen.getByRole('button', { name: '이번 주말' }))
    expect(router.state.location.search).toBe('?chip=weekend')
    // 이번 토·일(10.24 – 25)과 기간이 겹치는 축제
    await waitFor(
      () =>
        expect(rowNames()).toEqual([
          '서울억새축제',
          '정동야행',
          '이태원지구촌축제',
          '서울드럼페스티벌',
        ]),
      { timeout: 3000 },
    )
  })

  it('비로그인이 찜을 누르면 그 장소 이름으로 로그인 모달을 띄운다 (14-1)', async () => {
    renderRoute('/explore?guest=1')
    await userEvent.click(await screen.findByRole('button', { name: '한성백제문화제 찜하기' }))
    const dialog = screen.getByRole('dialog', { name: '로그인하고 찜해 두세요' })
    expect(within(dialog).getByText('한성백제문화제')).toBeInTheDocument()
  })

  it('찜하면 바로 하트가 채워지고 서버에 저장된다 (WISH_ADD)', async () => {
    renderRoute('/explore')
    await userEvent.click(await screen.findByRole('button', { name: '한성백제문화제 찜하기' }))
    expect(screen.getByRole('button', { name: '한성백제문화제 찜 빼기' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await waitFor(() => expect(db.likedIds.has(2)).toBe(true))
  })

  it('찜이 실패하면 되돌리고 안내한다', async () => {
    server.use(
      http.post('/api/wishes/:id', () =>
        HttpResponse.json(
          { code: 'INTERNAL_SERVER_ERROR', message: '잠시 후 다시 시도해주세요.', status: 500 },
          { status: 500 },
        ),
      ),
    )
    renderRoute('/explore')
    await userEvent.click(await screen.findByRole('button', { name: '한성백제문화제 찜하기' }))
    expect(await screen.findByRole('status')).toHaveTextContent('잠시 후 다시 시도해주세요.')
    expect(screen.getByRole('button', { name: '한성백제문화제 찜하기' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('이 지역에서 다시 찾기는 지금 지도 범위로 다시 받는다 (bbox)', async () => {
    const { router } = renderRoute('/explore')
    await screen.findByRole('row', { name: /정동야행/ })
    await userEvent.click(screen.getByRole('button', { name: '이 지역에서 다시 찾기' }))
    expect(new URLSearchParams(router.state.location.search).get('bbox')).toMatch(
      /^[\d.]+,[\d.]+,[\d.]+,[\d.]+$/,
    )
  })

  it('코스 추천을 누르면 비교 장소를 꼭 포함할 장소로 넘긴다 (11개 이상이면 처음 10개)', async () => {
    const ids = [1, 2, 3, 4, 5, 6, 7, 8, 9, 101, 102]
    useCompareStore.setState({ ids })
    const { router } = renderRoute('/explore')
    // 비교 장소를 받기 전에는 눌리지 않는다
    const recommend = await screen.findByRole('button', { name: '이 장소들로 코스 추천' })
    await waitFor(() => expect(recommend).toBeEnabled())
    await userEvent.click(recommend)
    await waitFor(() => expect(router.state.location.pathname).toBe('/recommend'))
    expect(router.state.location.state).toEqual({ mustVisitIds: ids.slice(0, 10) })
  })

  it('자세히 보고 돌아오면 고른 곳 카드가 그대로 열려 있다', async () => {
    const { router } = renderRoute('/explore')
    await userEvent.click(await screen.findByRole('button', { name: /^\d+\. 정동야행$/ }))
    await userEvent.click(screen.getByRole('link', { name: '자세히' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/places/3'))
    await router.navigate(-1)
    expect(await screen.findByRole('link', { name: '자세히' })).toHaveAttribute('href', '/places/3')
  })

  it('다른 조건으로 들어오면 고른 곳을 이어 쓰지 않는다', async () => {
    const { router } = renderRoute('/explore')
    await userEvent.click(await screen.findByRole('button', { name: /^\d+\. 정동야행$/ }))
    await userEvent.click(screen.getByRole('link', { name: '자세히' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/places/3'))
    // 정동야행이 들어 있는 다른 정렬로 들어온다
    await router.navigate('/explore?sort=popular')
    await screen.findByRole('row', { name: /정동야행/ })
    expect(screen.queryByRole('link', { name: '자세히' })).not.toBeInTheDocument()
  })

  it('목록에서 장소를 누르면 지도에 그 곳 카드를 띄운다', async () => {
    renderRoute('/explore')
    await userEvent.click(await screen.findByRole('row', { name: /정동야행/ }))
    expect(screen.getByRole('row', { name: /정동야행/ })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('link', { name: '자세히' })).toHaveAttribute('href', '/places/3')
  })
})
