import { RouterProvider } from 'react-router'
import { DesktopOnly } from './desktop-only'
import { AppProviders } from './providers'
import { router } from './router'

export function App() {
  return (
    <AppProviders>
      <DesktopOnly>
        <RouterProvider router={router} />
      </DesktopOnly>
    </AppProviders>
  )
}
