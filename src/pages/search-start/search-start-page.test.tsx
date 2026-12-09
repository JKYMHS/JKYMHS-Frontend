import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRecentSearchStore } from '@/features/explore'
import { useSessionStore } from '@/shared/api'
import { renderRoute } from '@/test/render-route'

describe('검색 시작 (03-5, 03-6) · FUNC-002-07 · CONTENT_AUTOCOMPLETE', () => {
  beforeEach(() => useRecentSearchStore.setState({ words: [] }))

  it('두 글자부터 자동완성을 관광지·축제·지역으로 묶어 보여 준다', async () => {
    renderRoute('/')
    const input = await screen.findByRole('textbox', { name: '축제, 관광지, 지역 이름으로 찾기' })
    await userEvent.type(input, '정')
    expect(screen.getByText('두 글자 이상 입력해 주세요')).toBeInTheDocument()
    await userEvent.type(input, '동')
    const listbox = screen.getByRole('listbox', { name: '자동완성' })
    expect(await within(listbox).findByRole('option', { name: /정동야행/ })).toHaveAttribute(
      'href',
      '/places/3',
    )
  })

  it('↓로 고르고 Enter를 누르면 그 장소로 가고 최근 검색에 남긴다', async () => {
    const { router } = renderRoute('/')
    const input = await screen.findByRole('textbox', { name: '축제, 관광지, 지역 이름으로 찾기' })
    await userEvent.type(input, '경복궁')
    await screen.findByRole('option', { name: /경복궁/ })
    await userEvent.keyboard('{ArrowDown}')
    expect(screen.getByRole('option', { name: /경복궁/ })).toHaveAttribute('aria-selected', 'true')
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(router.state.location.pathname).toBe('/places/101'))
    expect(useRecentSearchStore.getState().words).toEqual(['경복궁'])
  })

  it('그냥 Enter면 탐색에서 검색어로 찾는다', async () => {
    const { router } = renderRoute('/')
    await userEvent.type(
      await screen.findByRole('textbox', { name: '축제, 관광지, 지역 이름으로 찾기' }),
      '북촌{Enter}',
    )
    await waitFor(() => expect(router.state.location.pathname).toBe('/explore'))
    expect(router.state.location.search).toBe('?q=%EB%B6%81%EC%B4%8C')
  })

  it('추천 검색 칩은 탐색의 빠른 필터로 간다', async () => {
    renderRoute('/')
    expect(await screen.findByRole('link', { name: '이번 주말 축제' })).toHaveAttribute(
      'href',
      '/explore?chip=weekend',
    )
    expect(screen.getByRole('link', { name: '밤에 가기 좋은 곳' })).toHaveAttribute(
      'href',
      '/explore?chip=night',
    )
  })

  it('로그인 상태면 헤더에 기본 프로필(닉네임 첫 글자)을 보인다', async () => {
    renderRoute('/')
    const profile = await screen.findByRole('link', { name: '마이페이지' })
    await waitFor(() => expect(profile).toHaveTextContent('김'))
    expect(screen.queryByRole('link', { name: '로그인' })).not.toBeInTheDocument()
  })

  it('비로그인이면 프로필 대신 로그인·회원가입을 보인다 (PRD 6.1)', async () => {
    useSessionStore.getState().signOut()
    renderRoute('/')
    expect(await screen.findByRole('link', { name: '로그인' })).toHaveAttribute('href', '/login')
    expect(screen.getByRole('link', { name: '회원가입' })).toHaveAttribute('href', '/signup')
    expect(screen.queryByRole('link', { name: '마이페이지' })).not.toBeInTheDocument()
  })
})
