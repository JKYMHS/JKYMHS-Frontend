import { QueryClient } from '@tanstack/react-query'
import { AppError } from './errors'

/** TRD 5.2: staleTime 30초, 4xx는 재시도 안 함, 5xx·네트워크 오류는 1회 */
export function shouldRetry(failureCount: number, error: unknown) {
  if (error instanceof AppError && error.status >= 400 && error.status < 500) return false
  return failureCount < 1
}

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, retry: shouldRetry, refetchOnWindowFocus: false },
      mutations: { retry: false },
    },
  })
}
