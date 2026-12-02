import { reissue } from '@/shared/api'
import { env } from '@/shared/config/env'

/**
 * 앱을 그리기 전에 할 일 (TRD 4.1, 7장)
 * 1. 목업 모드면 MSW 워커를 띄운다 (실제 서버 모드에서는 번들에 넣지 않는다)
 * 2. 리프레시 쿠키로 세션을 복구한다. 실패하면 비로그인으로 시작한다
 */
export async function bootstrap() {
  if (env.apiMocking) {
    const { worker } = await import('@/mocks/browser')
    await worker.start({ onUnhandledFrame: 'bypass', quiet: true })
  }
  await reissue()
}
