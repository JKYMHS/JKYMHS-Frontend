import axios, { type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios'
import { toAppError } from './errors'
import { getAccessToken, useSessionStore } from './session'

/**
 * API 클라이언트 (TRD 5.1, 4.2).
 * - 같은 출처의 /api로 보낸다. 개발 중에는 Vite 프록시가, 목업 모드에서는 MSW가 받는다
 * - 쿠키(리프레시 토큰)를 보내려고 withCredentials
 * - 토큰 만료(401 UNAUTHORIZED)면 재발급을 한 번만 돌리고, 기다리던 요청을 새 토큰으로 다시 보낸다.
 *   비밀번호 틀림·캘린더 만료도 401이지만 code가 달라 다시 보내지 않는다
 * - 실패는 모두 AppError로 바꿔 던진다
 */
export const http = axios.create({
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
  // 배열 쿼리는 ids=1&ids=2 (스프링 @ModelAttribute List 바인딩)
  paramsSerializer: { indexes: null },
})

/** 재발급을 시도하지 않는 요청: 재발급 자체, 로그인류 (401이 곧 "틀렸다"는 뜻) */
const NO_REISSUE = [
  '/api/auth/reissue',
  '/api/auth/login',
  '/api/auth/signup',
  '/api/auth/google',
  '/api/auth/logout',
]

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean }

http.interceptors.request.use((config) => {
  const token = getAccessToken()
  if (token) config.headers.set('Authorization', `Bearer ${token}`)
  return config
})

let reissuing: Promise<string | undefined> | undefined

/** 리프레시 쿠키로 액세스 토큰을 다시 받는다. 동시에 불러도 요청은 하나 */
export function reissue(): Promise<string | undefined> {
  reissuing ??= axios
    .post<{ accessToken: string }>('/api/auth/reissue', undefined, {
      withCredentials: true,
      // 앱을 그리기 전에 기다리는 요청이라 서버가 멈춰 있어도 화면은 떠야 한다
      timeout: 10_000,
    })
    .then((res) => {
      useSessionStore.getState().signIn(res.data.accessToken)
      return res.data.accessToken
    })
    .catch(() => {
      useSessionStore.getState().signOut()
      return undefined
    })
    .finally(() => {
      reissuing = undefined
    })
  return reissuing
}

http.interceptors.response.use(
  (res) => res,
  async (error) => {
    const config = error.config as RetriableConfig | undefined
    const status = error.response?.status
    const url = config?.url ?? ''
    const skip = NO_REISSUE.some((path) => url.startsWith(path))
    const code = error.response?.data?.code
    const expired = status === 401 && (code === undefined || code === 'UNAUTHORIZED')
    if (expired && config && !config._retried && !skip) {
      config._retried = true
      const token = await reissue()
      if (token) {
        config.headers.set('Authorization', `Bearer ${token}`)
        return http(config)
      }
    }
    throw toAppError(error)
  },
)

/** 본문만 돌려주는 얇은 도우미 */
export const api = {
  get: <T>(url: string, config?: AxiosRequestConfig) =>
    http.get<T>(url, config).then((r) => r.data),
  post: <T>(url: string, body?: unknown, config?: AxiosRequestConfig) =>
    http.post<T>(url, body, config).then((r) => r.data),
  put: <T>(url: string, body?: unknown, config?: AxiosRequestConfig) =>
    http.put<T>(url, body, config).then((r) => r.data),
  patch: <T>(url: string, body?: unknown, config?: AxiosRequestConfig) =>
    http.patch<T>(url, body, config).then((r) => r.data),
  delete: <T>(url: string, config?: AxiosRequestConfig) =>
    http.delete<T>(url, config).then((r) => r.data),
}
