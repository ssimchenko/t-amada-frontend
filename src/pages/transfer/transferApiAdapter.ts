import type { SearchTransfersParams, TransferDto } from '@/entities/transfer'
import type { Flight } from '@/pages/flight-selection/types'
import type { Hotel } from '@/pages/hotel-selection/hotels'
import type { InsuranceSearch } from '@/pages/insurance/insuranceTrip'
import type { TransferOption } from './transferOptions'

export type TransferSearchTripContext = {
  search?: InsuranceSearch
  hotel?: Hotel
  outbound?: Flight
  inbound?: Flight
  passengers: number
}

export function mapTransfer(dto: TransferDto): TransferOption {
  const features = dto.baggageCapacityInfo
    ? dto.baggageCapacityInfo
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
    : []
  const price = Number(dto.price)
  return {
    id: dto.id,
    name: dto.model,
    vehicle: dto.vehicleTypeName,
    vehicleClass: dto.vehicleClass,
    capacity: dto.maxPassengers,
    availableCount: dto.capacity,
    features,
    routeType:
      dto.transferRouteType === 'ROUND_TRIP'
        ? 'ROUND_TRIP'
        : dto.transferRouteType === 'ONE_WAY'
          ? 'ONE_WAY'
          : undefined,
    price: Number.isFinite(price) ? price : 0,
    city: dto.city,
  }
}

export function getTransferSearchCity(trip: TransferSearchTripContext): string | undefined {
  const city =
    trip.outbound?.arrival.city ||
    trip.hotel?.city ||
    trip.search?.destination ||
    trip.inbound?.departure.city
  return city?.trim() || undefined
}

export function makeTransferSearchParams(
  trip: TransferSearchTripContext,
  roundTrip: boolean,
): SearchTransfersParams {
  const city = getTransferSearchCity(trip)
  const pickupLocation = trip.outbound
    ? `Аэропорт ${trip.outbound.arrival.city}, ${trip.outbound.arrival.airport}`
    : undefined
  const dropoffLocation = trip.hotel
    ? trip.hotel.address
      ? `${trip.hotel.name}, ${trip.hotel.address}`
      : trip.hotel.name
    : undefined

  return {
    city,
    pickupLocation,
    dropoffLocation,
    passengersCount: trip.passengers > 0 ? trip.passengers : undefined,
    routeType: roundTrip ? 'ROUND_TRIP' : 'ONE_WAY',
  }
}

export function getTransferTotalPrice(option: TransferOption, roundTrip: boolean): number {
  if (option.routeType === 'ROUND_TRIP') return option.price
  if (option.routeType === 'ONE_WAY') return roundTrip ? option.price * 2 : option.price
  return option.price * (roundTrip ? 2 : 1)
}
