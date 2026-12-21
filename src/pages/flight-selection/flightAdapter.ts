import type { FlightDto } from '@/entities/flight'
import type { Flight } from './types'

function localTime(value: string, offset: number): string {
  const date = new Date(new Date(value).getTime() + offset * 60_000)
  return `${String(date.getUTCHours()).padStart(2, '0')}:${String(date.getUTCMinutes()).padStart(2, '0')}`
}

function duration(minutes: number): string {
  return (
    [
      Math.floor(minutes / 60) ? `${Math.floor(minutes / 60)} ч` : '',
      minutes % 60 ? `${minutes % 60} мин` : '',
    ]
      .filter(Boolean)
      .join(' ') || '0 мин'
  )
}

export function mapFlight(dto: FlightDto): Flight {
  return {
    apiData: dto,
    id: dto.id,
    airline: dto.airlineName,
    code: dto.airlineCode,
    departure: {
      city: dto.departureCity,
      airport: dto.departureAirport,
      time: localTime(dto.departureTime, dto.departureUtcOffsetMinutes),
    },
    arrival: {
      city: dto.arrivalCity,
      airport: dto.arrivalAirport,
      time: localTime(dto.arrivalTime, dto.arrivalUtcOffsetMinutes),
    },
    duration: duration(dto.durationMinutes),
    stops: (dto.stops ?? []).map((stop) => ({ ...stop, duration: duration(stop.waitMinutes) })),
    segmentMinutes: dto.segmentMinutes,
    departureUtcOffsetMinutes: dto.departureUtcOffsetMinutes,
    arrivalDayOffset: dto.arrivalDayOffset,
    baggage: dto.hasBaggage
      ? dto.baggageWeightKg != null
        ? `${dto.baggageWeightKg} кг`
        : 'включён'
      : 'без багажа',
    travelClass: dto.flightClass === 'BUSINESS' ? 'business' : 'economy',
    price: Number(dto.price),
    totalPrice: Number(dto.totalPrice),
  }
}
