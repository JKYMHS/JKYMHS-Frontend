import { render } from '@testing-library/react'
import { AVATAR_TONES, avatarToneIndex } from './avatar-tone'
import { ProfileAvatar } from './profile-avatar'

describe('기본 프로필', () => {
  it('닉네임 첫 글자를 보이고, 화면 읽기에서는 숨긴다', () => {
    const { container } = render(<ProfileAvatar name="  민지" seed={1} />)
    const avatar = container.firstElementChild!
    expect(avatar).toHaveTextContent('민')
    expect(avatar).toHaveAttribute('aria-hidden')
  })

  it('같은 회원은 늘 같은 색이고, 회원 id로 색을 고른다', () => {
    const a = render(<ProfileAvatar name="김민지" seed={7} />).container.firstElementChild!
    const b = render(<ProfileAvatar name="다른 이름" seed={7} />).container.firstElementChild!
    expect(a.getAttribute('data-tone')).toBe(String(7 % AVATAR_TONES.length))
    expect(b.getAttribute('data-tone')).toBe(a.getAttribute('data-tone'))
  })

  it('id가 없으면 이름으로 색을 정하고, 결과는 늘 팔레트 안이다', () => {
    for (const seed of ['김민지', 'minji', '🇰🇷', '', -3, 2 ** 40]) {
      const i = avatarToneIndex(seed)
      expect(i).toBeGreaterThanOrEqual(0)
      expect(i).toBeLessThan(AVATAR_TONES.length)
      expect(avatarToneIndex(seed)).toBe(i)
    }
  })

  it('이름을 모르거나 비어 있으면 회색 사람 모양을 보인다', () => {
    for (const name of [undefined, null, '   ']) {
      const { container } = render(<ProfileAvatar name={name} />)
      const avatar = container.firstElementChild!
      expect(avatar).toHaveAttribute('data-tone', 'empty')
      expect(avatar).toHaveTextContent('')
    }
  })
})
