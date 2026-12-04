import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '@/mocks/db/state'
import { useSessionStore } from '@/shared/api'
import { renderRoute } from '@/test/render-route'

describe('마이페이지 계정 (C-1) · FUNC-001-15 · MEMBER_CONSENT_*', () => {
  it('행동 데이터를 끄면 삭제 안내를 거쳐 꺼지고 서버에 저장된다', async () => {
    renderRoute('/my/account')
    const toggle = await screen.findByRole('switch', { name: '행동 데이터 수집·이용' })
    await waitFor(() => expect(toggle).toBeChecked())
    await userEvent.click(toggle)
    const dialog = screen.getByRole('dialog', { name: '행동 데이터 수집을 끌까요?' })
    expect(toggle).toBeChecked()
    await userEvent.click(within(dialog).getByRole('button', { name: '끄고 삭제하기' }))
    await waitFor(() => expect(toggle).not.toBeChecked())
    expect(db.consents.BEHAVIOR_DATA).toBe(false)
    // 다른 동의는 그대로다
    expect(screen.getByRole('switch', { name: '위치 정보 이용' })).toBeChecked()
  })

  it('구글 연결을 해제한다 (MEMBER_GOOGLE_UNLINK)', async () => {
    renderRoute('/my/account')
    await userEvent.click(await screen.findByRole('button', { name: '연결 해제' }))
    expect(await screen.findByText('연결된 구글 계정이 없어요')).toBeInTheDocument()
  })

  it('비밀번호가 없는 계정은 구글 연결을 해제할 수 없다고 안내한다', async () => {
    db.member = { ...db.member, hasPassword: false }
    renderRoute('/my/account')
    await userEvent.click(await screen.findByRole('button', { name: '연결 해제' }))
    expect(await screen.findByRole('status')).toHaveTextContent(
      '비밀번호를 먼저 설정해야 구글 연결을 해제할 수 있습니다.',
    )
  })
})

describe('마이페이지 계정 — 이름 바꾸기 (C-1) · MEMBER_NICKNAME_UPDATE', () => {
  it('새 이름을 저장하고, 비우면 바꿀 수 없다', async () => {
    renderRoute('/my/account')
    await screen.findAllByText('김민지')
    await userEvent.click(screen.getByRole('button', { name: '바꾸기' }))
    const dialog = screen.getByRole('dialog', { name: '이름 바꾸기' })
    const input = within(dialog).getByRole('textbox', { name: '이름' })
    await userEvent.clear(input)
    expect(within(dialog).getByText('이름을 입력해 주세요')).toBeInTheDocument()
    await userEvent.type(input, '민지')
    await userEvent.click(within(dialog).getByRole('button', { name: '바꾸기' }))
    expect((await screen.findAllByText('민지')).length).toBeGreaterThan(0)
    expect(db.member.nickname).toBe('민지')
  })
})

describe('비밀번호 변경 (C-3) · FUNC-001-10 · MEMBER_PASSWORD_CHANGE', () => {
  it('현재 비밀번호가 틀리면 안내하고, 맞으면 바꾼다', async () => {
    renderRoute('/my/password')
    await userEvent.type(await screen.findByLabelText('현재 비밀번호'), 'wrong1234')
    await userEvent.type(screen.getByLabelText('새 비밀번호'), 'newtrip2026')
    await userEvent.type(screen.getByLabelText('새 비밀번호 확인'), 'newtrip2026')
    await userEvent.click(screen.getByRole('button', { name: '비밀번호 바꾸기' }))
    expect(await screen.findByText('현재 비밀번호가 올바르지 않습니다.')).toBeInTheDocument()

    await userEvent.clear(screen.getByLabelText('현재 비밀번호'))
    await userEvent.type(screen.getByLabelText('현재 비밀번호'), 'tripseoulgo1')
    await userEvent.click(screen.getByRole('button', { name: '비밀번호 바꾸기' }))
    expect(await screen.findByRole('status')).toHaveTextContent('비밀번호를 바꿨어요')
    expect(db.password).toBe('newtrip2026')
  })

  it('구글로만 가입한 계정은 "비밀번호 설정"이다 (MEMBER_PASSWORD_SET)', async () => {
    db.member = { ...db.member, hasPassword: false }
    renderRoute('/my/password')
    expect(await screen.findByRole('heading', { name: '비밀번호 설정' })).toBeInTheDocument()
    expect(screen.queryByLabelText('현재 비밀번호')).not.toBeInTheDocument()
  })
})

describe('캘린더 연동 (C-2) → 일괄 업로드 (D-1, D-2) · FUNC-005-01, 02', () => {
  it('연동 상태·기본 캘린더·올라간 여행을 보여 주고 기본 캘린더를 바꾼다', async () => {
    renderRoute('/my/calendar')
    expect(await screen.findByText('minji@gmail.com')).toBeInTheDocument()
    const select = await screen.findByRole('combobox', { name: '기본 캘린더' })
    await waitFor(() => expect(select).toHaveValue('cal-trip'))
    await userEvent.selectOptions(select, 'primary')
    await waitFor(() => expect(db.calendar.defaultCalendarId).toBe('primary'))
  })

  it('연동 직후 확정된 여행을 한꺼번에 올리고 결과를 보여 준다 (CALENDAR_BULK_UPLOAD)', async () => {
    renderRoute('/my/calendar?linked=1')
    const dialog = await screen.findByRole('dialog', {
      name: '확정된 여행 3개를 캘린더에 올릴까요?',
    })
    expect(within(dialog).getByRole('checkbox', { name: /가을 억새 하늘공원/ })).toHaveAttribute(
      'aria-checked',
      'false',
    )
    expect(dialog).toHaveTextContent('확정 전인 여행(부산 해운대 2박 3일)')
    await userEvent.click(within(dialog).getByRole('button', { name: '2개 여행 올리기' }))
    expect(
      await screen.findByRole('dialog', { name: '일정 10개를 올렸어요' }, { timeout: 5000 }),
    ).toBeInTheDocument()
  })

  it('연동 해제는 올린 일정 처리 방법을 고른다 (CALENDAR_DISCONNECT)', async () => {
    renderRoute('/my/calendar')
    await userEvent.click(await screen.findByRole('button', { name: '연동 해제' }))
    const dialog = screen.getByRole('dialog', { name: '캘린더 연동을 해제할까요?' })
    await userEvent.click(within(dialog).getByRole('radio', { name: /모두 지우기/ }))
    await userEvent.click(within(dialog).getByRole('button', { name: '연동 해제' }))
    expect(await screen.findByRole('button', { name: '구글 캘린더 연결' })).toBeInTheDocument()
    expect(db.calendar.linked).toBe(false)
  })
})

describe('사이드 메뉴 (C-4, C-5) · AUTH_LOGOUT, MEMBER_WITHDRAW', () => {
  it('내 이름과 이메일을 보여 준다', async () => {
    renderRoute('/my/preferences')
    expect(await screen.findByText('minji@example.com')).toBeInTheDocument()
  })

  it('로그아웃은 확인 후 세션을 비우고 로그인 화면으로 간다', async () => {
    const { router } = renderRoute('/my/preferences')
    await userEvent.click(await screen.findByRole('button', { name: '로그아웃' }))
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: '로그아웃' }),
    )
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(useSessionStore.getState().status).toBe('guest')
    expect(db.loggedIn).toBe(false)
  })

  it('회원 탈퇴는 안내 확인 → 본인 확인 → 최종 확인 뒤 탈퇴한다', async () => {
    const { router } = renderRoute('/my/preferences')
    await userEvent.click(await screen.findByRole('button', { name: '회원 탈퇴' }))
    expect(await screen.findByText('4개 여행 · 7개 일정안')).toBeInTheDocument()
    const next = screen.getByRole('button', { name: '다음: 본인 확인' })
    expect(next).toBeDisabled()
    await userEvent.click(screen.getByRole('checkbox', { name: '위 내용을 확인했어요' }))
    await userEvent.click(next)
    await userEvent.type(screen.getByLabelText('비밀번호'), 'tripseoulgo1')
    await userEvent.click(screen.getByRole('button', { name: '다음: 최종 확인' }))
    await userEvent.click(screen.getByRole('button', { name: '탈퇴하기' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(useSessionStore.getState().status).toBe('guest')
    // 탈퇴한 뒤 로그인 필요 화면에 가면 빈 화면이 아니라 로그인으로 간다
    await router.navigate('/trips')
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
  })
})
