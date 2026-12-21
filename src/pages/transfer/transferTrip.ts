import {
  getSelectedHotel,
  getRoomStayTotal,
  readRoomSelection,
  resolveSelectedRooms,
} from '@/pages/hotel-selection/roomSelection'
import { getTripFlightDetails, getTripFlightPrice } from '@/pages/hotel-selection/tripFlightPrice'
import {
  getInsurancePassengerCount,
  resolveInsuranceTotalPrice,
} from '@/pages/insurance/insurancePrice'
import { readInsuranceSelection } from '@/pages/insurance/insuranceSelection'
import type { InsuranceSearch } from '@/pages/insurance/insuranceTrip'
import { readHotelNights, readTripPeriod } from '@/shared/tripPeriodData'
import type { Flight } from '@/pages/flight-selection/types'

export function getArrivalDate(
  departureDate: string | null | undefined,
  flight: Flight | undefined,
) {
  if (!departureDate || !flight) return ''
  const date = new Date(`${departureDate}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return ''
  const offset = flight.arrivalDayOffset ?? (flight.arrival.time < flight.departure.time ? 1 : 0)
  date.setUTCDate(date.getUTCDate() + offset)
  return date.toISOString().slice(0, 10)
}

export function getDefaultPickupTime(arrivalTime: string | undefined) {
  if (!arrivalTime || !/^([01]\d|2[0-3]):[0-5]\d$/.test(arrivalTime)) return ''
  const [hours, minutes] = arrivalTime.split(':').map(Number)
  if (hours >= 22) return ''
  return `${String(hours + 2).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

export function getDefaultReturnTime(departureTime: string | undefined) {
  if (!departureTime || !/^([01]\d|2[0-3]):[0-5]\d$/.test(departureTime)) return ''
  const [hours, minutes] = departureTime.split(':').map(Number)
  if (hours < 4) return ''
  return `${String(hours - 4).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

export function readTransferTrip() {
  let search: InsuranceSearch
  try {
    search = JSON.parse(sessionStorage.getItem('trip-search') || 'null')
  } catch {
    search = null
  }
  const selection = readRoomSelection()
  const hotel = getSelectedHotel(selection)
  const rooms = resolveSelectedRooms(selection)
  const insurancePeriod = readTripPeriod('insurance-period', search)
  const insuranceSelection = readInsuranceSelection(insurancePeriod, search)
  const insurance = insuranceSelection?.plan ?? undefined
  const passengers = getInsurancePassengerCount(search)
  const nights = readHotelNights()
  const insurancePrice = insurance
    ? resolveInsuranceTotalPrice(
        insurance,
        insurancePeriod,
        search,
        Boolean(insuranceSelection?.matchesContext),
      )
    : null
  return {
    search,
    hotel,
    rooms,
    insurance,
    ...getTripFlightDetails(),
    passengers,
    nights,
    insurancePrice,
    total: getTripFlightPrice() + getRoomStayTotal(rooms, nights) + (insurancePrice ?? 0),
  }
}

export function formatTransferDate(value?: string | null) {
  if (!value) return 'Дата не выбрана'
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime())
    ? 'Дата не выбрана'
    : date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
}
