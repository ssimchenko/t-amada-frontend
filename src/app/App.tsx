import { Outlet, useRouterState } from '@tanstack/react-router'
import { useEffect } from 'react'
import { saveDraft } from '@/pages/my-trips/tripDraft'
import AppHeader from './layout/AppHeader'

function App() {
  const pathname = useRouterState({ select: (state) => state.location.pathname })

  useEffect(() => {
    saveDraft(pathname)
  }, [pathname])

  useEffect(() => {
    const persistDraft = () => saveDraft(window.location.pathname)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') persistDraft()
    }
    window.addEventListener('pagehide', persistDraft)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      window.removeEventListener('pagehide', persistDraft)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [])

  return (
    <div className="min-h-screen overflow-x-clip bg-background-primary">
      <AppHeader />
      <main className="mx-auto w-[calc(100%_-_36px)] max-w-[1296px] md:w-[calc(100%_-_64px)] lg:w-[calc(100%_-_144px)]">
        <Outlet />
      </main>
    </div>
  )
}

export default App
