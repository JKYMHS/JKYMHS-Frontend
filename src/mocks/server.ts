import { setupServer } from 'msw/node'
import { handlers } from './handlers'

/** 테스트용 목업 서버 (src/test/setup.ts) */
export const server = setupServer(...handlers)
