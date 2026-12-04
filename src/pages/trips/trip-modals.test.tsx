import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '@/mocks/db/state'
import { renderRoute } from '@/test/render-route'

describe('새 여행 만들기 (E-1)', () => {
  it('이름·기간·동행을 채워야 만들 수 있다', async () => {
    renderRoute('/trips')
    await userEvent.click(await screen.findByRole('button', { name: '새 여행' }))
    const dialog = screen.getByRole('dialog', { name: '새 여행 만들기' })
    const create = within(dialog).getByRole('button', { name: '만들기' })
    expect(create).toBeDisabled()

    await userEvent.type(within(dialog).getByLabelText('여행 이름'), '부산 바다')
    expect(within(dialog).getByText('5/30')).toBeInTheDocument()
    await userEvent.type(within(dialog).getByLabelText('가는 날'), '2026-12-19')
    await userEvent.type(within(dialog).getByLabelText('오는 날'), '2026-12-21')
    expect(within(dialog).getByText('2박 3일')).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: '친구' }))
    expect(create).toBeEnabled()
  })
})

describe('방문 확인 (E-3) · FUNC-003-09 · VISIT_CHECK_*', () => {
  it('못 갔어요를 고르면 별점이 꺼지고, 저장하면 배너가 사라진다', async () => {
    renderRoute('/trips')
    await userEvent.click(await screen.findByRole('button', { name: '방문 확인' }))
    const dialog = await screen.findByRole('dialog', { name: '가을 억새 하늘공원' })
    const visit = (name: string, label: string) =>
      userEvent.click(
        within(within(dialog).getByRole('radiogroup', { name: `${name} 방문 여부` })).getByRole(
          'radio',
          { name: label },
        ),
      )
    await visit('하늘공원', '다녀왔어요')
    expect(within(dialog).getByRole('radiogroup', { name: '하늘공원 만족도' })).toBeInTheDocument()
    await visit('서울억새축제', '못 갔어요')
    expect(
      within(dialog).queryByRole('radiogroup', { name: '서울억새축제 만족도' }),
    ).not.toBeInTheDocument()

    await userEvent.click(within(dialog).getByRole('button', { name: '저장' }))
    expect(await screen.findByRole('status')).toHaveTextContent('방문 1/2을 저장했어요')
    expect(screen.queryByText(/다녀오셨나요/)).not.toBeInTheDocument()
  })
})

describe('내 여행 목록 (11-1) · FUNC-004-03 · TRIP_LIST', () => {
  it('필터별 개수와 다가오는·지난 여행을 나눠 보여 준다', async () => {
    renderRoute('/trips')
    expect(await screen.findByRole('button', { name: '확정 전 1' })).toBeInTheDocument()
    expect(screen.getByText('다가오는 여행 3')).toBeInTheDocument()
    expect(screen.getByText('지난 여행 1')).toBeInTheDocument()
    const row = screen.getAllByRole('row').find((r) => r.textContent?.includes('부산 해운대'))!
    expect(row).toHaveTextContent('아직 확정 전')
    await userEvent.click(screen.getByRole('button', { name: '확정 전 1' }))
    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(1))
  })
})

describe('기존 여행에 장소 추가 (E-2)', () => {
  it('축제 기간과 겹치는 여행을 먼저 고르고, 담으면 알림을 띄운다 (TRIP_TARGETS · ITEM_ADD)', async () => {
    renderRoute('/places/4')
    await userEvent.click(await screen.findByRole('button', { name: '일정에 추가' }))
    const dialog = await screen.findByRole('dialog', { name: '어느 여행에 담을까요?' })
    // 이태원지구촌축제(10.24 – 25)와 겹치는 "고궁과 정동 야행"
    expect(within(dialog).getByRole('radio', { name: /고궁과 정동 야행/ })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    await userEvent.click(within(dialog).getByRole('button', { name: '담기' }))
    expect(await screen.findByRole('status')).toHaveTextContent('고궁과 정동 야행에 담았어요')
    expect(db.plans.find((p) => p.id === 1)!.days[0].map((s) => s.contentId)).toContain(4)
  })

  it('같은 날 이미 있는 장소면 안내하고 "그래도 담기"로 다시 담는다', async () => {
    renderRoute('/places/6')
    await userEvent.click(await screen.findByRole('button', { name: '일정에 추가' }))
    const dialog = await screen.findByRole('dialog', { name: '어느 여행에 담을까요?' })
    // 청계천 야경 1일차에 빛초롱이 이미 있다
    await userEvent.click(within(dialog).getByRole('button', { name: '담기' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      '이미 같은 날에 추가된 장소입니다.',
    )
    await userEvent.click(within(dialog).getByRole('button', { name: '그래도 담기' }))
    expect(await screen.findByRole('status')).toHaveTextContent(
      '빛초롱 보러 가는 청계천에 담았어요',
    )
  })
})
