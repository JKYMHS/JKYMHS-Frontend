/** 기본 프로필 색 (profile-avatar.tsx) */

/** 옅은 바탕 + 진한 글자. 글자 대비는 모두 4.5:1 이상 */
export const AVATAR_TONES = [
  { bg: '#EAF6FE', fg: '#0B6FB0' }, // 하늘
  { bg: '#FDEDE7', fg: '#B23F1F' }, // 노을
  { bg: '#E8F5EE', fg: '#1B6E45' }, // 숲
  { bg: '#F1EAFB', fg: '#6E3DB0' }, // 라벤더
  { bg: '#FBF3E2', fg: '#8A5800' }, // 모래
  { bg: '#E9EFFB', fg: '#2453A8' }, // 바다
] as const

/** 같은 입력이면 늘 같은 색 번호 */
export function avatarToneIndex(seed: number | string) {
  if (typeof seed === 'number') return Math.abs(Math.trunc(seed)) % AVATAR_TONES.length
  let hash = 0
  for (const ch of seed) hash = (hash * 31 + ch.codePointAt(0)!) | 0
  return Math.abs(hash) % AVATAR_TONES.length
}
