import type { BookingStepDto } from '@/entities/order'
import { readSavedTripSearch } from '@/features/trip-search/tripSearchParams'
import { readFlightSelection } from '@/pages/flight-selection/flightSelection'
import { readRoomSelection } from '@/pages/hotel-selection/roomSelection'

export function getReselection(steps: BookingStepDto[]) {
  const search = readSavedTripSearch()
  if (
    !search?.departureDate ||
    !search.origin ||
    !search.destination ||
    (!search.isOneWay && !search.returnDate)
  )
    return null

  // A cancelled step can be compensation for another supplier's failure.
  const failed = steps.find((s) => s.status === 'FAILED')
  const target =
    failed ??
    steps.find((s) => s.status === 'CANCELLED' && (s.type === 'FLIGHT' || s.type === 'HOTEL'))
  if (!target || (target.type !== 'FLIGHT' && target.type !== 'HOTEL')) return null
  const flights = readFlightSelection()
  if (
    !flights.outbound ||
    steps.some(
      (s) =>
        s.type === 'FLIGHT' &&
        s.resourceId !== (s.flightDirection === 'RETURN' ? flights.return : flights.outbound),
    )
  )
    return null
  const hotel = target.type === 'HOTEL'
  if (hotel && readRoomSelection()?.hotelId !== target.resourceId) return null
  const replaceReturn = !hotel && target.flightDirection === 'RETURN'
  return {
    id: target.id,
    label: hotel ? 'Выбрать другой отель' : 'Выбрать другой билет',
    to: hotel ? ('/hotels' as const) : ('/flights' as const),
    replaceReturn,
    prepare() {
      if (hotel) {
        sessionStorage.removeItem('selected-room')
        sessionStorage.removeItem('selected-hotel')
      } else {
        const next = replaceReturn
          ? { ...flights, return: null, returnFlight: null }
          : { ...flights, outbound: null, outboundFlight: null }
        sessionStorage.setItem('selected-flights', JSON.stringify(next))
      }
      sessionStorage.removeItem('selected-transfer')
      sessionStorage.removeItem('transfer-schedule')
    },
  }
}
