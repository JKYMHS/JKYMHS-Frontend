import type { Companion } from '@/features/recommend/api/types'

/** 동행 선택지 (PRD 003-01, 004-01). 값은 API 코드 */
export const COMPANION_OPTIONS: { code: Companion; label: string }[] = [
  { code: 'alone', label: '혼자' },
  { code: 'couple', label: '연인' },
  { code: 'friends', label: '친구' },
  { code: 'kids', label: '아이 동반' },
  { code: 'parents', label: '부모님' },
]

export const COMPANION_LABEL = Object.fromEntries(
  COMPANION_OPTIONS.map((c) => [c.code, c.label]),
) as Record<Companion, string>
