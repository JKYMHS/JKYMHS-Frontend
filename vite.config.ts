import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
      // 개발 중에는 /api 요청을 백엔드로 넘겨 쿠키·CORS 문제를 피한다 (TRD 5.1)
      proxy: env.VITE_API_BASE_URL
        ? {
            '/api': {
              target: env.VITE_API_BASE_URL,
              changeOrigin: true,
              // 브라우저에게는 같은 출처 요청이다. Origin을 그대로 넘기면 백엔드가 다른 출처로 보고 403으로 막는다
              configure: (proxy) =>
                proxy.on('proxyReq', (proxyReq) => proxyReq.removeHeader('origin')),
            },
          }
        : undefined,
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      css: false,
      // 화면 테스트는 lazy route + MSW 응답을 기다리므로 병렬 실행에서 5초를 넘길 수 있다
      testTimeout: 15_000,
    },
  }
})
