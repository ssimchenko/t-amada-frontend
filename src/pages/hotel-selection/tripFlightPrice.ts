import { readFlightSelection } from '@/pages/flight-selection/flightSelection'

export function getTripFlightDetails() {
  try {
    const search = JSON.parse(sessionStorage.getItem('trip-search') || 'null') as {
      isOneWay: boolean
      passengers: { adults: number; children: number; infants?: number }
    } | null
    const selected = readFlightSelection()
    const outbound = selected.outboundFlight ?? undefined
    const inbound = search?.isOneWay ? undefined : (selected.returnFlight ?? undefined)
    return {
      outbound,
      inbound,
      passengers: search ? search.passengers.adults + search.passengers.children : 1,
      passengerCounts: search
        ? { ...search.passengers, infants: search.passengers.infants ?? 0 }
        : null,
    }
  } catch {
    return { outbound: undefined, inbound: undefined, passengers: 1, passengerCounts: null }
  }
}

export function getTripFlightPrice(): number {
  const { outbound, inbound, passengers } = getTripFlightDetails()
  return (
    (outbound?.totalPrice ?? (outbound?.price ?? 0) * passengers) +
    (inbound?.totalPrice ?? (inbound?.price ?? 0) * passengers)
  )
}
