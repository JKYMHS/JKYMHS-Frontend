import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { AppProviders } from '@/app/providers'
import { routes } from '@/app/router'
import { createQueryClient } from '@/shared/api'

/** 앱 경로표 그대로 주소 하나를 그린다. state는 navigate(..., { state })로 넘어온 값 */
export function renderRoute(path: string, state?: unknown) {
  const { pathname, search } = new URL(path, 'http://localhost')
  const router = createMemoryRouter(routes, {
    initialEntries: [state === undefined ? path : { pathname, search, state }],
  })
  const client = createQueryClient()
  client.setDefaultOptions({ queries: { retry: false, staleTime: Infinity } })
  return {
    router,
    client,
    ...render(
      <AppProviders client={client}>
        <RouterProvider router={router} />
      </AppProviders>,
    ),
  }
}
