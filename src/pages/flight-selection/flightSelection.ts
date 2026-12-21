import { outboundFlights, returnFlights } from './mockFlights'
import type { Flight } from './types'

export type FlightSelection = {
  outbound: string | null
  return: string | null
  outboundFlight?: Flight | null
  returnFlight?: Flight | null
}

export function readFlightSelection(): FlightSelection {
  try {
    const value = JSON.parse(
      sessionStorage.getItem('selected-flights') || 'null',
    ) as FlightSelection | null
    if (!value) return { outbound: null, return: null }
    return {
      ...value,
      outboundFlight:
        value.outboundFlight ??
        outboundFlights.find((flight) => flight.id === value.outbound) ??
        null,
      returnFlight:
        value.returnFlight ?? returnFlights.find((flight) => flight.id === value.return) ?? null,
    }
  } catch {
    return { outbound: null, return: null }
  }
}
