import type { RouteObject } from 'react-router'
import { RouterProvider, type RouterProviderProps } from 'react-router/dom'
import { AppShell } from './components/AppShell'
import { AuthProvider } from './components/AuthProvider'
import { ToastProvider } from './components/Toast'
import type { AuthBackend } from './lib/auth/backend'
import { AdminPage } from './pages/AdminPage'
import { DashboardPage } from './pages/DashboardPage'
import { ErrorPage } from './pages/ErrorPage'
import { FollowingPage } from './pages/FollowingPage'
import { PrivacyPage, TermsPage } from './pages/LegalPages'
import { ListingFormPage } from './pages/ListingFormPage'
import { ListingPage } from './pages/ListingPage'
import { MePage } from './pages/MePage'
import { NotFoundPage } from './pages/NotFoundPage'
import { NotificationsPage } from './pages/NotificationsPage'
import { OrdersPage } from './pages/OrdersPage'
import { PostPage } from './pages/PostPage'
import { SearchPage } from './pages/SearchPage'
import { ShopPage } from './pages/ShopPage'
import { SignInPage } from './pages/SignInPage'
import { TodayPage } from './pages/TodayPage'

export const routes: RouteObject[] = [
  {
    element: <AppShell />,
    // Only for a crash in the header or tabs themselves.
    errorElement: <ErrorPage />,
    children: [
      {
        // A crash in one screen leaves the header and tabs working.
        errorElement: <ErrorPage />,
        children: [
          { index: true, element: <TodayPage /> },
          { path: 'search', element: <SearchPage /> },
          { path: 'post', element: <PostPage /> },
          { path: 'post/new', element: <ListingFormPage /> },
          { path: 'post/:id', element: <ListingFormPage /> },
          { path: 'dashboard', element: <DashboardPage /> },
          { path: 'orders', element: <OrdersPage /> },
          { path: 'notifications', element: <NotificationsPage /> },
          { path: 'admin', element: <AdminPage /> },
          { path: 'following', element: <FollowingPage /> },
          { path: 'me', element: <MePage /> },
          { path: 'sign-in', element: <SignInPage /> },
          { path: 'listing/:id', element: <ListingPage /> },
          { path: 'shop/:id', element: <ShopPage /> },
          { path: 'terms', element: <TermsPage /> },
          { path: 'privacy', element: <PrivacyPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]

export function App({
  router,
  loadAuth,
}: {
  router: RouterProviderProps['router']
  /** Replaces the sign-in server, for tests. */
  loadAuth?: () => Promise<AuthBackend>
}) {
  return (
    <ToastProvider>
      <AuthProvider load={loadAuth}>
        <RouterProvider router={router} />
      </AuthProvider>
    </ToastProvider>
  )
}
