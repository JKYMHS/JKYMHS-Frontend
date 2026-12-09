import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach } from 'vitest'
import { useCompareStore } from '@/features/compare'
import { useExploreViewStore } from '@/features/explore'
import { useSignupStore } from '@/features/auth'
import { emptyDraft, useRecommendDraftStore } from '@/features/recommend'
import { resetDb } from '@/mocks/db/state'
import { MOCK_ACCESS_TOKEN } from '@/mocks/handlers/utils'
import { server } from '@/mocks/server'
import { useSessionStore } from '@/shared/api'

// 화면은 lazy route로 불러오므로 첫 import가 병렬 실행 중에는 1초를 넘길 수 있다
configure({ asyncUtilTimeout: 5000 })

// Radix가 쓰는 브라우저 API 중 jsdom에 없는 것
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub
Element.prototype.scrollIntoView ??= () => {}
Element.prototype.hasPointerCapture ??= () => false
Element.prototype.releasePointerCapture ??= () => {}

// 화면 테스트는 MSW 목업 서버(실제 API와 같은 경로·형식)에 붙는다. 처리하지 않은 요청은 실패로 본다
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterAll(() => server.close())

// 테스트마다 목업 DB와 세션을 처음 상태(로그인됨)로 되돌린다
beforeEach(() => {
  resetDb()
  localStorage.clear()
  sessionStorage.clear()
  useCompareStore.setState({ ids: [] })
  useExploreViewStore.setState({ views: {} })
  useRecommendDraftStore.setState({ draft: emptyDraft() })
  useSignupStore.getState().clear()
  useSessionStore.getState().signIn(MOCK_ACCESS_TOKEN)
})

afterEach(() => {
  cleanup()
  server.resetHandlers()
})
