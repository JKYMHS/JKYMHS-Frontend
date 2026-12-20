/**
 * 배포 사이트의 /api 요청을 백엔드로 넘긴다 (개발 중 Vite 프록시와 같은 일, vite.config.ts).
 * - 브라우저에게는 같은 출처라 리프레시 쿠키(Path=/api/auth)가 그대로 오간다
 * - Origin은 지운다. 남기면 백엔드 CORS가 다른 출처로 보고 403으로 막는다
 * - 리다이렉트는 따라가지 않고 그대로 돌려준다
 * - 백엔드는 IP로 로그인·인증 메일 횟수를 센다(getRemoteAddr). Worker를 거치면 모두 Cloudflare IP로
 *   보이므로, Cloudflare가 확인한 접속 IP(CF-Connecting-IP)를 X-Forwarded-For로 넘긴다.
 *   사용자가 보낸 X-Forwarded-For는 믿지 않고 덮어쓴다
 */
export async function proxyToApi(request: Request, apiOrigin: string): Promise<Response> {
  const url = new URL(request.url)
  const target = new URL(url.pathname + url.search, apiOrigin)
  const headers = new Headers(request.headers)
  headers.delete('origin')
  headers.delete('host')
  const clientIp = request.headers.get('cf-connecting-ip')
  if (clientIp) headers.set('x-forwarded-for', clientIp)
  else headers.delete('x-forwarded-for')
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD'
  return fetch(target, {
    method: request.method,
    headers,
    body: hasBody ? await request.arrayBuffer() : undefined,
    redirect: 'manual',
  })
}
