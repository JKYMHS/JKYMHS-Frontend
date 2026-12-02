import { useEffect, useRef } from 'react'

/** 목록 끝에 닿으면 onEndReached를 부른다 (무한 스크롤, PRD 002-01) */
export function useEndReached(onEndReached?: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || !onEndReached || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) onEndReached()
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [onEndReached])
  return ref
}
