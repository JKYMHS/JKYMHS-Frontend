/**
 * 로그인 뒤 돌아갈 주소 (PRD 5.0, TRD 3장). 서비스 안의 경로만 허용하고,
 * 외부 주소("//evil.com", "https://…")면 검색 시작으로 보낸다 (오픈 리다이렉트 방지).
 */
export function safeReturnTo(raw: string | null | undefined) {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return '/'
  return raw
}

/** 지금 주소를 복귀 주소로 붙인 로그인 경로 */
export function loginPath(returnTo: string) {
  return `/login?returnTo=${encodeURIComponent(safeReturnTo(returnTo))}`
}
