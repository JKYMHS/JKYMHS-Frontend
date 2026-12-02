/** 큰 수 짧게: 980 → "980", 1234 → "1.2k", 12500 → "12.5k" */
export function compactCount(n: number) {
  if (n < 1000) return String(n)
  const k = Math.round(n / 100) / 10
  return `${Number.isInteger(k) ? k.toFixed(0) : k}k`
}

/** 거리: 450 → "450m", 1200 → "1.2km" */
export function distanceLabel(meters: number) {
  return meters < 1000 ? `${meters}m` : `${(Math.round(meters / 100) / 10).toFixed(1)}km`
}
