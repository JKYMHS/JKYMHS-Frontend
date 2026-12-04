/** VERIFICATION_CODE_MISMATCH의 description "남은 시도 횟수: 3" → 3 */
export function remainingAttempts(description?: string) {
  const match = description?.match(/(\d+)\s*$/)
  return match ? Number(match[1]) : undefined
}
