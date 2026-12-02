import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '@/mocks/db/state'
import { renderRoute } from '@/test/render-route'

const PATH = '/trips/1/calendar'

describe('캘린더에 올리기 (12) · FUNC-005-03, 04 · CALENDAR_PREVIEW', () => {
  it('확정 일정안 항목 중 동기화된 것은 빼고 올릴 개수를 센다', async () => {
    renderRoute(PATH)
    expect(await screen.findByRole('button', { name: '2개 올리기' })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: '덕수궁 올리기' })).toHaveAttribute(
      'aria-checked',
      'false',
    )
    await userEvent.click(screen.getByRole('checkbox', { name: '경복궁 올리기' }))
    expect(screen.getByRole('button', { name: '1개 올리기' })).toBeInTheDocument()
    await userEvent.click(screen.getAllByRole('button', { name: '이 날 전체' })[0])
    expect(screen.getByRole('button', { name: '6개 올리기' })).toBeInTheDocument()
  })
})

describe('캘린더 업로드 동작 · CALENDAR_LIST, CALENDAR_UPLOAD, CALENDAR_JOB_STATUS', () => {
  it('쓸 수 있는 캘린더만 고르고, 올리면 작업이 끝난 뒤 결과를 알린다', async () => {
    renderRoute(PATH)
    await userEvent.click(await screen.findByRole('button', { name: /캘린더: 여행/ }))
    expect(screen.queryByRole('menuitem', { name: '대한민국의 휴일' })).not.toBeInTheDocument()
    await userEvent.click(await screen.findByRole('menuitem', { name: '김민지' }))
    expect(screen.getByRole('button', { name: /캘린더: 김민지/ })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: '2개 올리기' }))
    expect(
      await screen.findByText(/"김민지" 캘린더에 일정 2개를 올렸어요/, {}, { timeout: 5000 }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '0개 올리기' })).toBeDisabled()
  })

  it('캘린더가 연동되지 않았으면 마이페이지 연동으로 안내하고 올리지 않는다', async () => {
    db.calendar.linked = false
    renderRoute(PATH)
    expect(await screen.findByRole('link', { name: /연동이 필요해요/ })).toHaveAttribute(
      'href',
      '/my/calendar',
    )
    await waitFor(() => expect(screen.getByRole('button', { name: '2개 올리기' })).toBeDisabled())
  })

  it('확정 일정안이 없는 여행이면 안내한다', async () => {
    renderRoute('/trips/3/calendar')
    expect(await screen.findByRole('alert')).toBeInTheDocument()
  })
})
