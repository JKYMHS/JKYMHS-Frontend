import { Link } from 'react-router'
import { cn } from '@/shared/lib/cn'
import { ProfileAvatar } from '@/shared/ui'
import { useMe } from '../api/queries'

/**
 * 프로필 버튼 → 마이페이지 (PRD 6.1 글로벌 헤더, 검색 시작 헤더).
 * 기본 프로필(닉네임 첫 글자 + 회원별 색). 마이페이지에 있으면 하늘색 테두리
 */
export function ProfileLink({ active = false }: { active?: boolean }) {
  const me = useMe().data
  return (
    <Link
      to="/my/likes"
      aria-label="마이페이지"
      aria-current={active ? 'page' : undefined}
      className={cn(
        'shrink-0 rounded-full ring-offset-2 transition-shadow outline-none focus-visible:ring-2 focus-visible:ring-sky',
        active ? 'ring-2 ring-sky' : 'hover:ring-2 hover:ring-line-strong',
      )}
    >
      <ProfileAvatar name={me?.nickname} seed={me?.id} size="sm" />
    </Link>
  )
}
