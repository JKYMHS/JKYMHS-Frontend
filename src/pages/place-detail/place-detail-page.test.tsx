import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderRoute } from '@/test/render-route'

describe('상세 이미지 갤러리 (05) · FUNC-002-04', () => {
  it('+N을 누르면 3번째 사진부터 보고, 앞뒤로 넘긴다', async () => {
    renderRoute('/places/6')
    await userEvent.click(await screen.findByRole('button', { name: '사진 6장 더 보기' }))
    const dialog = screen.getByRole('dialog', { name: '서울빛초롱축제' })
    expect(within(dialog).getByText('3 / 8')).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: '다음 사진' }))
    expect(within(dialog).getByText('4 / 8')).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: '사진 1 보기' }))
    await userEvent.click(within(dialog).getByRole('button', { name: '이전 사진' }))
    expect(within(dialog).getByText('8 / 8')).toBeInTheDocument()
  })
})

describe('상세 (05) · FUNC-002-04, 09 · CONTENT_DETAIL', () => {
  it('상세 정보와 함께 가기 좋은 곳을 API에서 받아 보여 준다', async () => {
    renderRoute('/places/6')
    expect(await screen.findByRole('heading', { name: '서울빛초롱축제' })).toBeInTheDocument()
    expect(screen.getByText('2026.11.01 – 11.17')).toBeInTheDocument()
    expect(screen.getByText('D-13')).toBeInTheDocument()
    // 도보 15분(1km) 안의 관광지·축제 최대 4곳
    const picks = await screen.findAllByRole('checkbox', { name: /코스에 같이 담기/ })
    expect(picks.length).toBeGreaterThan(0)
    expect(picks.length).toBeLessThanOrEqual(4)
  })

  it('함께 가기 좋은 곳을 체크하고 추천받으면 상세 장소와 함께 넘긴다', async () => {
    const { router } = renderRoute('/places/6')
    await userEvent.click(await screen.findByRole('checkbox', { name: '청계천 코스에 같이 담기' }))
    expect(screen.getByText('+1')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '이 장소로 코스 추천받기' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/recommend'))
    expect(router.state.location.state).toEqual({ mustVisitIds: [6, 109] })
  })

  it('없는 장소면 안내한다 (RESOURCE_NOT_FOUND)', async () => {
    renderRoute('/places/9999')
    expect(await screen.findByRole('alert')).toHaveTextContent('요청한 리소스를 찾을 수 없습니다.')
  })
})

describe('상세 기간 표시', () => {
  it('해를 넘기는 기간은 양쪽에 연도를 붙인다', async () => {
    const { http, HttpResponse } = await import('msw')
    const { server } = await import('@/mocks/server')
    const { contentSeeds, toDetail } = await import('@/mocks/db/contents')
    const seed = {
      ...contentSeeds.find((s) => s.id === 6)!,
      start: '2022-11-01',
      end: '2026-12-31',
    }
    server.use(http.get('/api/contents/6', () => HttpResponse.json(toDetail(seed, false, 0))))
    renderRoute('/places/6')
    expect(await screen.findByText('2022.11.01 – 2026.12.31')).toBeInTheDocument()
  })
})
