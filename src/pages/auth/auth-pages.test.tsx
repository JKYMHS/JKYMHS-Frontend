import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSignupStore } from '@/features/auth'
import { db } from '@/mocks/db/state'
import { useSessionStore } from '@/shared/api'
import { renderRoute } from '@/test/render-route'

/** 목업 인증 코드 */
const CODE = '482913'

beforeEach(() => {
  db.loggedIn = false
  useSessionStore.getState().signOut()
})

describe('로그인 (01) · FUNC-001-01 · AUTH_LOGIN', () => {
  it('서비스 소개와 예시 코스, 구글 로고가 있는 버튼을 보인다', async () => {
    renderRoute('/login')
    const intro = await screen.findByRole('region', { name: '어디 갈래 소개' })
    expect(within(intro).getByText('예시 화면')).toBeInTheDocument()
    expect(within(intro).getByText('경복궁')).toBeInTheDocument()
    const google = screen.getByRole('button', { name: 'Google로 계속하기' })
    expect(google.querySelector('svg')).not.toBeNull()
  })

  it('로그인하면 복귀 주소로 간다', async () => {
    const { router } = renderRoute('/login?returnTo=%2Ftrips')
    await userEvent.type(await screen.findByLabelText('이메일'), 'minji@example.com')
    await userEvent.type(screen.getByLabelText('비밀번호'), 'tripseoulgo1')
    await userEvent.click(screen.getByRole('button', { name: '로그인' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/trips'))
    expect(useSessionStore.getState().status).toBe('authed')
  })

  it('틀리면 어느 쪽이 틀렸는지 구분하지 않고 안내한다 (INVALID_CREDENTIALS)', async () => {
    renderRoute('/login')
    await userEvent.type(await screen.findByLabelText('이메일'), 'minji@example.com')
    await userEvent.type(screen.getByLabelText('비밀번호'), 'wrongpass1')
    await userEvent.click(screen.getByRole('button', { name: '로그인' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '이메일 또는 비밀번호가 올바르지 않습니다.',
    )
  })

  it('구글로만 가입한 계정이면 구글 로그인을 안내한다 (GOOGLE_ONLY_ACCOUNT)', async () => {
    renderRoute('/login')
    await userEvent.type(await screen.findByLabelText('이메일'), 'google@example.com')
    await userEvent.type(screen.getByLabelText('비밀번호'), 'whatever1')
    await userEvent.click(screen.getByRole('button', { name: '로그인' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('구글 로그인을 이용해주세요')
  })

  it('외부 복귀 주소는 무시하고 검색 시작으로 간다', async () => {
    const { router } = renderRoute('/login?returnTo=%2F%2Fevil.com')
    await userEvent.type(await screen.findByLabelText('이메일'), 'minji@example.com')
    await userEvent.type(screen.getByLabelText('비밀번호'), 'tripseoulgo1')
    await userEvent.click(screen.getByRole('button', { name: '로그인' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
  })

  it('로그인 필요 화면에 비로그인으로 오면 복귀 주소와 함께 로그인으로 보낸다', async () => {
    const { router } = renderRoute('/trips/1')
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(router.state.location.search).toBe('?returnTo=%2Ftrips%2F1')
  })
})

describe('회원가입 1단계 (A-1) · FUNC-001-07 · AUTH_EMAIL_SEND', () => {
  it('이미 가입된 이메일이면 안내하고, 새 이메일이면 인증 메일을 받고 2단계로 간다', async () => {
    const { router } = renderRoute('/signup?step=1')
    const email = await screen.findByLabelText('이메일')
    await userEvent.type(email, 'minji@example.com')
    await userEvent.type(screen.getByLabelText('비밀번호'), 'trip2026')
    expect(screen.getByLabelText('숫자 포함 충족')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('비밀번호 확인'), 'trip2026')
    await userEvent.click(screen.getByRole('button', { name: '인증 메일 받기' }))
    expect(await screen.findByText(/이미 가입된 이메일이에요/)).toBeInTheDocument()

    await userEvent.clear(email)
    await userEvent.type(email, 'new@example.com')
    await userEvent.click(screen.getByRole('button', { name: '인증 메일 받기' }))
    await waitFor(() => expect(router.state.location.search).toBe('?step=2'))
    expect(await screen.findByText('new@example.com')).toBeInTheDocument()
  })
})

describe('회원가입 전체 · FUNC-001-05~07 · AUTH_EMAIL_VERIFY, AUTH_SIGNUP', () => {
  it('코드를 확인하고 약관에 동의하면 가입되고 온보딩으로 간다. 위치 동의도 함께 저장한다', async () => {
    useSignupStore.getState().set({ email: 'new@example.com', password: 'trip2026' })
    const { router } = renderRoute('/signup?step=2')
    await userEvent.type(await screen.findByLabelText('인증 코드 6자리'), '111111')
    await userEvent.click(screen.getByRole('button', { name: '확인' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('4번 더 입력할 수 있어요')

    const code = screen.getByLabelText('인증 코드 6자리')
    await userEvent.clear(code)
    await userEvent.type(code, CODE)
    await userEvent.click(screen.getByRole('button', { name: '확인' }))
    expect(await screen.findByRole('heading', { name: '약관에 동의해 주세요' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: '동의하고 가입하기' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/onboarding'))
    expect(db.member.email).toBe('new@example.com')
    expect(db.consents.LOCATION).toBe(true)
    expect(useSessionStore.getState().status).toBe('authed')
  })

  it('새로고침해서 앞 단계 값이 없으면 1단계부터 다시 한다', async () => {
    const { router } = renderRoute('/signup?step=3')
    await waitFor(() => expect(router.state.location.search).toBe('?step=1'))
  })
})

describe('비밀번호 찾기 (A-2, A-3) · FUNC-001-09 · AUTH_PASSWORD_RESET', () => {
  it('코드를 받고, 틀리면 남은 횟수를, 맞으면 새 비밀번호 단계로 간다', async () => {
    const { router } = renderRoute('/password/reset')
    await userEvent.type(await screen.findByLabelText('이메일'), 'minji@example.com')
    await userEvent.click(screen.getByRole('button', { name: '코드 받기' }))
    expect(await screen.findByText(/코드를 보냈어요/)).toBeInTheDocument()
    const code = screen.getByLabelText('인증 코드 6자리')
    await userEvent.type(code, '123456')
    await userEvent.click(screen.getByRole('button', { name: '확인' }))
    expect(await screen.findByText(/4번 더 입력할 수 있어요/)).toBeInTheDocument()
    await userEvent.clear(code)
    await userEvent.type(code, CODE)
    await userEvent.click(screen.getByRole('button', { name: '확인' }))
    await waitFor(() => expect(router.state.location.search).toBe('?step=2'))
    expect(
      await screen.findByRole('heading', { name: '새 비밀번호를 정해 주세요' }),
    ).toBeInTheDocument()
  })

  it('새 비밀번호로 바꾸면 로그인 화면에 완료 알림이 뜬다', async () => {
    const { router } = renderRoute('/password/reset?step=2', {
      email: 'minji@example.com',
      verificationToken: 'mock-verification',
    })
    await userEvent.type(await screen.findByLabelText('새 비밀번호'), 'trip2026')
    await userEvent.type(screen.getByLabelText('새 비밀번호 확인'), 'trip2026')
    await userEvent.click(screen.getByRole('button', { name: '비밀번호 바꾸기' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(await screen.findByRole('status')).toHaveTextContent('비밀번호를 바꿨어요')
  })
})

describe('이메일 인증 코드 (02, A-2) · FUNC-001-06', () => {
  afterEach(() => vi.useRealTimers())

  it('쿨타임이 끝나면 코드를 다시 받을 수 있고, 남은 시간이 처음부터 다시 간다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    useSignupStore.getState().set({ email: 'new@example.com', password: 'trip2026' })
    renderRoute('/signup?step=2')
    const resend = await screen.findByRole('button', { name: /코드 다시 받기/ })
    expect(resend).toBeDisabled()
    expect(resend).toHaveTextContent('(60초)')

    await act(() => vi.advanceTimersByTimeAsync(60_000))
    expect(resend).toBeEnabled()
    expect(screen.getByText('04:00')).toBeInTheDocument()

    await user.click(resend)
    expect(await screen.findByText('05:00')).toBeInTheDocument()
    expect(resend).toHaveTextContent('(60초)')
    expect(screen.getByText(/새 코드를 보냈어요/)).toBeInTheDocument()
  })

  it('유효 시간이 지나면 만료를 알리고 확인을 막는다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    useSignupStore.getState().set({ email: 'new@example.com', password: 'trip2026' })
    renderRoute('/signup?step=2')
    await screen.findByRole('button', { name: /코드 다시 받기/ })
    await act(() => vi.advanceTimersByTimeAsync(300_000))
    expect(screen.getByRole('alert')).toHaveTextContent('코드가 만료됐어요')
    expect(screen.getByRole('button', { name: '확인' })).toBeDisabled()
  })

  it('이메일 바꾸기는 1단계로 돌아간다', async () => {
    useSignupStore.getState().set({ email: 'new@example.com', password: 'trip2026' })
    const { router } = renderRoute('/signup?step=2')
    await userEvent.click(await screen.findByRole('button', { name: '이메일 바꾸기' }))
    expect(router.state.location.search).toBe('?step=1')
  })
})

describe('약관 보기 (02-2) · FUNC-001-05', () => {
  it('보기에서 본문을 보고, 동의를 누르면 체크된다', async () => {
    useSignupStore
      .getState()
      .set({ email: 'a@b.com', password: 'trip2026', verificationToken: 'x' })
    renderRoute('/signup?step=3')
    const checkbox = await screen.findByRole('checkbox', { name: '위치 정보 이용' })
    await userEvent.click(checkbox)
    expect(checkbox).not.toBeChecked()
    await userEvent.click(screen.getByRole('button', { name: '위치 정보 이용 보기' }))
    const dialog = screen.getByRole('dialog', { name: '위치 정보 이용' })
    expect(dialog).toHaveTextContent('좌표는 저장하지 않아요')
    await userEvent.click(within(dialog).getByRole('button', { name: '동의' }))
    expect(checkbox).toBeChecked()
  })
})

describe('구글 계정 연결 (A-4) · AUTH_GOOGLE_LINK', () => {
  it('구글 로그인에서 넘어온 연결 토큰과 비밀번호로 연결하고 로그인한다', async () => {
    const { router } = renderRoute('/link-account', {
      linkToken: 'mock-link',
      email: 'minji@example.com',
      returnTo: '/trips',
    })
    await userEvent.type(await screen.findByLabelText('비밀번호'), 'tripseoulgo1')
    await userEvent.click(screen.getByRole('button', { name: '연결하고 로그인' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/trips'))
  })

  it('연결 토큰 없이 오면 로그인으로 보낸다', async () => {
    const { router } = renderRoute('/link-account')
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
  })
})
