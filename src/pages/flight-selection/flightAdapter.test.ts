import { describe, expect, it } from 'vitest'
import { mapFlight } from './flightAdapter'
import type { FlightDto } from '@/entities/flight'

describe('mapFlight', () => {
  it('uses airport local times and server group price', () => {
    const dto: FlightDto = {
      id: 'real-id',
      flightNumber: 'SU-1',
      airlineCode: 'SU',
      airlineName: 'Аэрофлот',
      departureCity: 'Москва',
      arrivalCity: 'Екатеринбург',
      departureAirport: 'SVO',
      arrivalAirport: 'SVX',
      departureTime: '2026-12-03T20:30:00Z',
      arrivalTime: '2026-12-03T23:00:00Z',
      durationMinutes: 150,
      departureUtcOffsetMinutes: 180,
      arrivalUtcOffsetMinutes: 300,
      arrivalDayOffset: 1,
      stopsCount: 0,
      stops: [],
      segmentMinutes: [150],
      hasBaggage: true,
      baggageWeightKg: 23,
      flightClass: 'ECONOMY',
      availableSeats: 10,
      price: '10000.00',
      totalPrice: '27000.00',
    }
    const flight = mapFlight(dto)
    expect(flight.departure.time).toBe('23:30')
    expect(flight.arrival.time).toBe('04:00')
    expect(flight.arrivalDayOffset).toBe(1)
    expect(flight.totalPrice).toBe(27000)
    expect(flight.id).toBe('real-id')
  })
})
