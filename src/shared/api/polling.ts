/** polling 간격 (TRD 6장). 서버가 준 pollAfterMs를 따르고, 없으면 2초 */
export const DEFAULT_POLL_MS = 2000

export function pollInterval(data: { pollAfterMs?: number | null } | undefined) {
  const ms = data?.pollAfterMs
  return typeof ms === 'number' && ms > 0 ? ms : DEFAULT_POLL_MS
}
