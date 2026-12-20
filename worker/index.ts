import { proxyToApi } from './api-proxy'

/**
 * Cloudflare Workers 진입점 (TRD 12장 배포).
 * /api/* 는 백엔드로 넘기고, 나머지는 빌드한 정적 파일(dist)을 준다.
 * 모르는 주소는 index.html로 보내 SPA 라우터가 받는다 (wrangler.jsonc의 not_found_handling)
 */
type Env = {
  API_ORIGIN: string
  ASSETS: { fetch: (request: Request) => Promise<Response> }
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url)
    if (pathname === '/api' || pathname.startsWith('/api/')) {
      return proxyToApi(request, env.API_ORIGIN)
    }
    return env.ASSETS.fetch(request)
  },
}
