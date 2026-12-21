import { useLocation, useNavigate } from '@tanstack/react-router'
import FlightSelectionPage from './FlightSelectionPage'

declare module '@tanstack/react-router' {
  interface HistoryState {
    replaceReturn?: boolean
  }
}

function FlightsRoutePage() {
  const replaceReturn = useLocation({ select: (location) => location.state.replaceReturn })
  const navigate = useNavigate()
  return (
    <FlightSelectionPage
      replaceReturn={replaceReturn}
      onComplete={() => void navigate({ to: '/hotels' })}
    />
  )
}

export default FlightsRoutePage
