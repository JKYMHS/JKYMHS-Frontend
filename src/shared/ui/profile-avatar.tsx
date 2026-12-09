import { UserRound } from 'lucide-react'
import { cn } from '@/shared/lib/cn'
import { firstLetter } from '@/shared/lib/first-letter'
import { AVATAR_TONES, avatarToneIndex } from './avatar-tone'

/**
 * 기본 프로필 (헤더·마이페이지).
 * 서버에 프로필 사진이 없어서 이름 첫 글자와 색으로 사람을 구분한다.
 * - 색은 회원 id(없으면 이름)로 정해 늘 같은 사람은 같은 색이다
 * - 아래쪽 언덕 두 겹은 "어디 갈래"의 풍경을 옅게 깐 것이다
 * - 이름을 아직 모르면(불러오는 중) 회색 사람 모양을 보인다
 */

const SIZES = {
  sm: 'size-[34px] text-[14px]',
  md: 'size-11 text-[17px]',
  lg: 'size-16 text-[24px]',
} as const

export type AvatarSize = keyof typeof SIZES

export function ProfileAvatar({
  name,
  seed,
  size = 'sm',
  className,
}: {
  name?: string | null
  /** 색을 고정할 값. 보통 회원 id */
  seed?: number
  size?: AvatarSize
  className?: string
}) {
  const initial = name ? firstLetter(name) : undefined

  if (!initial) {
    return (
      <span
        aria-hidden
        data-tone="empty"
        className={cn(
          'flex shrink-0 items-center justify-center rounded-full bg-map text-muted',
          SIZES[size],
          className,
        )}
      >
        <UserRound className="size-[55%]" strokeWidth={1.8} />
      </span>
    )
  }

  const tone = avatarToneIndex(seed ?? name!.trim())
  const { bg, fg } = AVATAR_TONES[tone]
  return (
    <span
      aria-hidden
      data-tone={tone}
      style={{ backgroundColor: bg, color: fg }}
      className={cn(
        'relative flex shrink-0 items-center justify-center overflow-hidden rounded-full font-bold tracking-[-0.02em] select-none',
        SIZES[size],
        className,
      )}
    >
      <svg viewBox="0 0 40 40" className="absolute inset-0 size-full" aria-hidden>
        <path d="M-2 33 Q11 25 22 31 T42 29 V42 H-2 Z" fill="currentColor" opacity="0.1" />
        <path d="M-2 37 Q14 31 26 36 T42 35 V42 H-2 Z" fill="currentColor" opacity="0.14" />
      </svg>
      <span className="relative -translate-y-[4%] leading-none">{initial}</span>
    </span>
  )
}
