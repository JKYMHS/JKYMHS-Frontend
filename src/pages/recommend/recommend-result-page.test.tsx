import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '@/mocks/db/state'
import { renderRoute } from '@/test/render-route'

/** 목업 DB에 끝난 추천을 하나 더 넣는다 */
function seedResult(patch: { fallback?: boolean; fail?: boolean } = {}) {
  const base = db.recommendations.get(1)!
  db.recommendations.set(50, { ...base, id: 50, fallback: false, fail: false, ...patch })
  return '/recommend/50'
}

describe('추천 결과 (09) · FUNC-003-02~05, 10 · RECOMMEND_RESULT', () => {
  it('코스 3개 중 첫 코스를 일차 타임라인과 함께 보여 준다', async () => {
    renderRoute('/recommend/1')
    expect(await screen.findByRole('heading', { name: '고궁과 정동 야행' })).toBeInTheDocument()
    expect(screen.getByText('서울 중구 종로구 · 1박 2일 · 친구')).toBeInTheDocument()
    expect(screen.getAllByRole('tab', { name: /코스 \d/ })).toHaveLength(3)
    expect(screen.getByRole('button', { name: /경복궁/ })).toHaveTextContent('개장 직후라')
    // 꼭 포함한 정동야행
    const required = screen
      .getAllByRole('button', { name: /정동야행/ })
      .find((b) => b.textContent?.includes('축제'))
    expect(required).toHaveTextContent('꼭 포함')
    // 이동 구간: 대중교통 기준, 택시 시간은 대안으로 (PRD 003-03)
    expect(screen.getAllByText(/버스 1회 \d+분 · 택시 \d+분/).length).toBeGreaterThan(0)
  })

  it('생성 중이면 서버가 알려 준 단계를 보여 준다 (polling)', async () => {
    renderRoute('/recommend/2')
    expect(await screen.findByText('코스를 짜고 있어요')).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent(
        '운영 시간 확인하기',
      ),
    )
  })

  it('다시 추천하면 새 요청으로 가고, 직전 결과로 돌아갈 수 있다 (RECOMMEND_RETRY)', async () => {
    const { router } = renderRoute('/recommend/1')
    await userEvent.click(await screen.findByRole('button', { name: /다시 추천\s*3\/10/ }))
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: '다시 추천' }),
    )
    await waitFor(() => expect(router.state.location.pathname).not.toBe('/recommend/1'))
    expect(
      await screen.findByText('같은 조건으로 다시 추천한 코스예요', {}, { timeout: 12_000 }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /다시 추천\s*4\/10/ })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '직전 결과로 돌아가기' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/recommend/1'))
  }, 20_000)

  it('식사 시간에서 근처 음식점을 고르면 슬롯에 들어가고 바꿀 수 있다 (CONTENT_NEARBY)', async () => {
    renderRoute('/recommend/1')
    await userEvent.click(await screen.findByRole('button', { name: /주변 음식점 8곳 보기/ }))
    await userEvent.click(await screen.findByRole('button', { name: /북촌 손만두/ }))
    expect(screen.getByText('북촌 손만두')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: '바꾸기' })).toHaveLength(1)
  })

  it('기본 추천 코스(FALLBACK)면 안내하고, 목업에서는 횟수 미차감도 알린다', async () => {
    renderRoute(seedResult({ fallback: true }))
    const notice = await screen.findByRole('status')
    expect(notice).toHaveTextContent('기본 추천 코스예요')
    expect(notice).toHaveTextContent('추천 횟수는 차감되지 않았어요')
  })

  it('AI 코스면 기본 추천 코스 안내가 없다', async () => {
    renderRoute('/recommend/1')
    await screen.findByRole('heading', { name: '고궁과 정동 야행' })
    expect(screen.queryByText('기본 추천 코스예요')).not.toBeInTheDocument()
  })

  it('AI·기본 코스 모두 실패하면 안내하고 횟수가 차감되지 않았다고 알린다', async () => {
    const path = seedResult({ fail: true })
    db.recommendations.get(50)!.polls = 5
    renderRoute(path)
    expect(
      await screen.findByRole('heading', { name: '코스를 만들지 못했어요' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('추천 횟수는 차감되지 않았어요')
  })

  it('만료된 결과면 안내한다 (RESOURCE_NOT_FOUND)', async () => {
    renderRoute('/recommend/999')
    expect(await screen.findByRole('alert')).toHaveTextContent('요청한 리소스를 찾을 수 없습니다.')
  })
})

describe('추천 결과 저장 (11-4) · FUNC-004-07 · RECOMMEND_SAVE', () => {
  it('날짜가 같은 여행을 먼저 고르고, 저장하면 그 여행으로 간다', async () => {
    const { router } = renderRoute('/recommend/1?modal=save')
    const dialog = await screen.findByRole('dialog', { name: '어디에 저장할까요?' })
    const matched = within(dialog).getByRole('radio', { name: /고궁과 정동 야행/ })
    expect(matched).toHaveAttribute('aria-checked', 'true')
    expect(matched).toHaveTextContent('날짜가 같아요')
    await userEvent.click(
      within(dialog).getByRole('checkbox', { name: '이 일정안을 확정으로 바꾸기' }),
    )
    await userEvent.click(within(dialog).getByRole('button', { name: '저장' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/trips/1'))
    const saved = db.plans.at(-1)!
    expect(saved.tripId).toBe(1)
    expect(db.trips[0].confirmedPlanId).toBe(saved.id)
  })

  it('편집하기는 저장한 뒤 그 일정안 편집으로 간다', async () => {
    const { router } = renderRoute('/recommend/1')
    await userEvent.click(await screen.findByRole('button', { name: '편집하기' }))
    const dialog = await screen.findByRole('dialog', { name: '어디에 저장할까요?' })
    await userEvent.click(within(dialog).getByRole('button', { name: '저장' }))
    await waitFor(() =>
      expect(router.state.location.pathname).toMatch(/^\/trips\/1\/plans\/\d+\/edit$/),
    )
  })
})
