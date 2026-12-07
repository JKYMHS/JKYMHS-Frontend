import { useState } from 'react'
import { cn } from '@/shared/lib/cn'

/**
 * 대표 이미지. 부모 상자(자리 색)를 꽉 채우고, 주소가 없거나 못 불러오면 그리지 않아 자리 색이 보인다.
 * 부모는 position: relative 여야 한다
 */
export function ThumbImage({ src, className }: { src?: string | null; className?: string }) {
  // 실패한 주소를 기억해, 다른 주소로 바뀌면 다시 그린다
  const [failedSrc, setFailedSrc] = useState<string>()
  if (!src || failedSrc === src) return null
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setFailedSrc(src)}
      className={cn('absolute inset-0 size-full object-cover', className)}
    />
  )
}
