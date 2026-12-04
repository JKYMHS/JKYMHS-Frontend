import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '@/mocks/db/state'
import { renderRoute } from '@/test/render-route'

describe('온보딩 취향 입력 (03) · FUNC-001-13 · TRAVEL_STYLE_LIST', () => {
  it('여행 스타일은 3개까지만 고를 수 있다', async () => {
    renderRoute('/onboarding')
    for (const name of [/문화·역사/, /미식/, /자연/]) {
      await userEvent.click(await screen.findByRole('button', { name }))
    }
    const shopping = screen.getByRole('button', { name: /쇼핑/ })
    await userEvent.click(shopping)
    expect(shopping).toHaveAttribute('aria-pressed', 'false')

    await userEvent.click(screen.getByRole('button', { name: /자연/ }))
    await userEvent.click(shopping)
    expect(shopping).toHaveAttribute('aria-pressed', 'true')
  })
})

describe('온보딩 2~5단계 (B-1~B-4) · MEMBER_PREFERENCE_SAVE', () => {
  it('고른 값을 마지막 단계에 요약하고 시작하기로 저장한 뒤 복귀 주소로 간다', async () => {
    db.member = { ...db.member, onboardingStatus: 'NOT_STARTED' }
    const { router } = renderRoute('/onboarding?returnTo=%2Fexplore')
    await userEvent.click(await screen.findByRole('button', { name: /미식/ }))
    await userEvent.click(screen.getByRole('button', { name: '다음' }))
    await userEvent.click(await screen.findByRole('radio', { name: /여유롭게/ }))
    await userEvent.click(screen.getByRole('button', { name: '다음' }))
    await userEvent.click(screen.getByRole('radio', { name: /이른 아침/ }))
    await userEvent.click(screen.getByRole('button', { name: '다음' }))
    await userEvent.click(screen.getByRole('switch', { name: '계단이 적고 평탄한 길 위주로 짜기' }))
    await userEvent.click(screen.getByRole('button', { name: '다음' }))

    const summary = screen.getByRole('region', { name: '고른 취향' })
    expect(summary).toHaveTextContent('여유롭게 · 2~3곳')
    expect(summary).toHaveTextContent('이른 아침 09:00')
    expect(summary).toHaveTextContent('이동 편의켬')

    await userEvent.click(screen.getByRole('button', { name: '시작하기' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/explore'))
    expect(db.preferences).toMatchObject({
      styleIds: ['food'],
      pace: 'relaxed',
      timeOfDay: 'early',
      accessible: true,
    })
    expect(db.member.onboardingStatus).toBe('DONE')
  })

  it('나중에 하기는 건너뛴 것으로 남기고 넘어간다 (MEMBER_ONBOARDING_SKIP)', async () => {
    db.member = { ...db.member, onboardingStatus: 'NOT_STARTED' }
    const { router } = renderRoute('/onboarding')
    await userEvent.click(await screen.findByRole('button', { name: '나중에 하기' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(db.member.onboardingStatus).toBe('SKIPPED')
  })
})
