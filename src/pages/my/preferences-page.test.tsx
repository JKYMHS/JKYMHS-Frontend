import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '@/mocks/db/state'
import { renderRoute } from '@/test/render-route'

describe('마이페이지 취향 설정 (13) · FUNC-001-14 · MEMBER_PREFERENCE_*', () => {
  it('저장된 취향을 받아 보여 주고, 바꾸면 트레이에 보이고 되돌릴 수 있다', async () => {
    renderRoute('/my/preferences')
    const pet = await screen.findByRole('switch', { name: /반려동물/ })
    expect(pet).not.toBeChecked()
    await userEvent.click(pet)
    expect(await screen.findByText(/바뀐 항목/)).toHaveTextContent('반려동물')
    await userEvent.click(screen.getByRole('button', { name: '되돌리기' }))
    expect(screen.queryByText(/바뀐 항목/)).not.toBeInTheDocument()
  })

  it('저장하면 서버에 보내고 트레이가 사라진다', async () => {
    renderRoute('/my/preferences')
    await userEvent.click(await screen.findByRole('switch', { name: /반려동물/ }))
    await userEvent.click(screen.getByRole('button', { name: '저장' }))
    await waitFor(() => expect(screen.queryByText(/바뀐 항목/)).not.toBeInTheDocument())
    expect(db.preferences?.pet).toBe(true)
  })
})
