import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '@/mocks/db/state'
import { renderRoute } from '@/test/render-route'

const PATH = '/trips/1'

async function planMenu(plan: string, item: string) {
  await userEvent.click(await screen.findByRole('button', { name: `${plan} 메뉴` }))
  await userEvent.click(await screen.findByRole('menuitem', { name: new RegExp(item) }))
}

const planRow = (name: string) =>
  screen.getAllByRole('row').find((r) => r.textContent?.includes(name))!
const findPlanRow = (name: string) =>
  waitFor(() => expect(planRow(name)).toBeTruthy()).then(() => planRow(name))

describe('여행 상세 (11-2) · FUNC-004-04, 05, 08 · TRIP_DETAIL, PLAN_*', () => {
  it('여행·일정안·확정안 타임라인을 API에서 받아 보여 준다', async () => {
    renderRoute(PATH)
    expect(await screen.findByRole('heading', { name: '고궁과 정동 야행' })).toBeInTheDocument()
    expect(screen.getByText('10.24 – 10.25')).toBeInTheDocument()
    expect(within(await findPlanRow('기본 코스')).getByText('확정')).toBeInTheDocument()
    const day1 = await screen.findByRole('list', { name: '1일차 장소' })
    await waitFor(() => expect(within(day1).getAllByRole('listitem')).toHaveLength(5))
    expect(day1).toHaveTextContent('경복궁')
  })

  it('여행 정보를 고치면 제목과 기간이 바뀐다', async () => {
    renderRoute(PATH)
    await userEvent.click(await screen.findByRole('button', { name: '여행 정보 수정' }))
    const dialog = screen.getByRole('dialog', { name: '여행 정보 수정' })
    const name = within(dialog).getByLabelText('여행 이름')
    await userEvent.clear(name)
    await userEvent.type(name, '정동 야행 주말')
    await userEvent.clear(within(dialog).getByLabelText('오는 날'))
    await userEvent.type(within(dialog).getByLabelText('오는 날'), '2026-10-26')
    await userEvent.click(within(dialog).getByRole('button', { name: '저장' }))
    expect(await screen.findByRole('heading', { name: '정동 야행 주말' })).toBeInTheDocument()
    expect(screen.getByText('10.24 – 10.26')).toBeInTheDocument()
    expect(db.trips[0]).toMatchObject({ title: '정동 야행 주말', endDate: '2026-10-26' })
  })

  it('초안을 확정으로 바꾸면 기존 확정안은 초안이 된다', async () => {
    renderRoute(PATH)
    await planMenu('비 오는 날 코스', '확정으로 바꾸기')
    await userEvent.click(screen.getByRole('button', { name: '확정하기' }))
    await waitFor(() =>
      expect(within(planRow('비 오는 날 코스')).getByText('확정')).toBeInTheDocument(),
    )
    expect(within(planRow('기본 코스')).getByText('초안')).toBeInTheDocument()
    expect(db.trips[0].confirmedPlanId).toBe(2)
  })

  it('확정안 메뉴에는 "확정으로 바꾸기"가 없다', async () => {
    renderRoute(PATH)
    await userEvent.click(await screen.findByRole('button', { name: '기본 코스 메뉴' }))
    expect(await screen.findByRole('menuitem', { name: '이름 바꾸기' })).toBeInTheDocument()
    expect(screen.queryByRole('menuitem', { name: '확정으로 바꾸기' })).not.toBeInTheDocument()
  })

  it('이름 바꾸기·복제·삭제', async () => {
    renderRoute(PATH)
    await planMenu('정동 중심 여유 코스', '이름 바꾸기')
    const input = screen.getByRole('textbox', { name: '일정안 이름' })
    await userEvent.clear(input)
    await userEvent.type(input, '정동 산책')
    await userEvent.click(screen.getByRole('button', { name: '바꾸기' }))
    await findPlanRow('정동 산책')

    await planMenu('정동 산책', '복제')
    expect(await findPlanRow('정동 산책 사본')).toHaveTextContent('초안')

    await planMenu('정동 산책 사본', '삭제')
    await userEvent.click(screen.getByRole('button', { name: '삭제' }))
    await waitFor(() =>
      expect(screen.getAllByRole('row').some((r) => r.textContent?.includes('사본'))).toBe(false),
    )
  })

  it('일정안 추가 → 직접 만들기는 빈 일정안 편집으로 간다', async () => {
    const { router } = renderRoute(PATH)
    await userEvent.click(await screen.findByRole('button', { name: /일정안 추가/ }))
    await userEvent.click(await screen.findByRole('menuitem', { name: /직접 만들기/ }))
    await waitFor(() => expect(router.state.location.pathname).toMatch(/\/plans\/\d+\/edit$/))
    expect(await screen.findByText('이 날은 아직 장소가 없어요')).toBeInTheDocument()
  })

  it('여행 삭제는 확인 후 내 여행으로 간다', async () => {
    const { router } = renderRoute(PATH)
    await userEvent.click(await screen.findByRole('button', { name: '여행 메뉴' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: '여행 삭제' }))
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: '여행 삭제' }),
    )
    await waitFor(() => expect(router.state.location.pathname).toBe('/trips'))
    expect(db.trips.some((t) => t.id === 1)).toBe(false)
  })

  it('마지막 일정안은 지울 수 없다', async () => {
    renderRoute('/trips/2')
    await userEvent.click(await screen.findByRole('button', { name: '청계천 야경 메뉴' }))
    expect(await screen.findByRole('menuitem', { name: /삭제/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
  })

  it('여행을 복제한다 (TRIP_COPY)', async () => {
    renderRoute(PATH)
    await userEvent.click(await screen.findByRole('button', { name: '여행 메뉴' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: '여행 복제' }))
    expect(await screen.findByRole('status')).toHaveTextContent('사본" 여행을 만들었어요')
    expect(db.trips.at(-1)?.title).toBe('고궁과 정동 야행 사본')
  })
})
