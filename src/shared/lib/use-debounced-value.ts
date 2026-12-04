import { useEffect, useState } from 'react'

/** 값이 ms 동안 바뀌지 않으면 그 값을 돌려준다 (자동완성 300ms, PRD 002-07) */
export function useDebouncedValue<T>(value: T, ms = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), ms)
    return () => window.clearTimeout(timer)
  }, [value, ms])
  return debounced
}
