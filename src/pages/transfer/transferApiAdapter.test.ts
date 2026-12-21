import { describe, expect, it } from 'vitest'
import type { TransferDto } from '@/entities/transfer'
import {
  getTransferSearchCity,
  getTransferTotalPrice,
  makeTransferSearchParams,
  mapTransfer,
} from './transferApiAdapter'

describe('transfer API adapter', () => {
  it('maps backend TransferDto to TransferOption using maxPassengers and baggage info', () => {
    const dto: TransferDto = {
      id: 'veh-1',
      model: 'Mercedes-Benz V-Class (VIP Minivan)',
      city: 'Сочи',
      vehicleClass: 'MINIVAN',
      vehicleTypeName: 'Минивэн',
      capacity: 4,
      maxPassengers: 6,
      baggageCapacityInfo: 'увеличенный багажник, 6 мест багажа',
      transferRouteType: 'ROUND_TRIP',
      price: '9800.00',
    }

    const mapped = mapTransfer(dto)
    expect(mapped).toEqual({
      id: 'veh-1',
      name: 'Mercedes-Benz V-Class (VIP Minivan)',
      vehicle: 'Минивэн',
      vehicleClass: 'MINIVAN',
      capacity: 6,
      availableCount: 4,
      features: ['увеличенный багажник', '6 мест багажа'],
      routeType: 'ROUND_TRIP',
      price: 9800,
      city: 'Сочи',
    })
  })

  it('handles missing baggageCapacityInfo gracefully', () => {
    const dto: TransferDto = {
      id: 'veh-2',
      model: 'Skoda Octavia',
      city: 'Казань',
      vehicleClass: 'STANDARD',
      vehicleTypeName: 'Седан',
      capacity: 2,
      maxPassengers: 4,
      baggageCapacityInfo: null,
      transferRouteType: 'ONE_WAY',
      price: '1400.00',
    }

    const mapped = mapTransfer(dto)
    expect(mapped.features).toEqual([])
    expect(mapped.routeType).toBe('ONE_WAY')
    expect(mapped.price).toBe(1400)
  })

  it('builds search params including selected flight, hotel, passengers, and routeType', () => {
    const params = makeTransferSearchParams(
      {
        search: {
          destination: 'Сочи',
          departureDate: '2026-12-01',
          returnDate: '2026-12-05',
          isOneWay: false,
          passengers: { adults: 2, children: 1, infants: 1 },
        },
        outbound: {
          id: 'fl-1',
          airline: 'Аэрофлот',
          code: 'SU',
          departure: { city: 'Москва', airport: 'SVO', time: '09:00' },
          arrival: { city: 'Сочи', airport: 'AER', time: '12:30' },
          duration: '3 ч 30 мин',
          stops: [],
          baggage: '23 кг',
          travelClass: 'economy',
          price: 10000,
        },
        hotel: {
          id: 'hot-1',
          name: 'Radisson Blu',
          address: 'ул. Голубая, 1А',
          city: 'Сочи',
          stars: 5,
          description: 'Сочи',
          details: '',
          amenities: [],
          price: 9000,
          image: '',
          breakfast: true,
        },
        passengers: 4,
      },
      true,
    )

    expect(params).toEqual({
      city: 'Сочи',
      pickupLocation: 'Аэропорт Сочи, AER',
      dropoffLocation: 'Radisson Blu, ул. Голубая, 1А',
      passengersCount: 4,
      routeType: 'ROUND_TRIP',
    })
  })

  it('prefers outbound arrival city, then hotel city, then search destination', () => {
    expect(
      getTransferSearchCity({
        outbound: {
          id: 'fl-1',
          airline: 'SU',
          code: 'SU',
          departure: { city: 'Москва', airport: 'SVO', time: '09:00' },
          arrival: { city: 'Казань', airport: 'KZN', time: '10:30' },
          duration: '1 ч 30 мин',
          stops: [],
          baggage: 'включён',
          travelClass: 'economy',
          price: 5000,
        },
        hotel: {
          id: 'h-1',
          name: 'Отель',
          address: '',
          city: 'Сочи',
          stars: 4,
          description: '',
          details: '',
          amenities: [],
          price: 5000,
          image: '',
          breakfast: false,
        },
        search: { destination: 'Москва' },
        passengers: 1,
      }),
    ).toBe('Казань')

    expect(
      getTransferSearchCity({
        hotel: {
          id: 'h-1',
          name: 'Отель',
          address: '',
          city: 'Екатеринбург',
          stars: 4,
          description: '',
          details: '',
          amenities: [],
          price: 5000,
          image: '',
          breakfast: false,
        },
        passengers: 1,
      }),
    ).toBe('Екатеринбург')
  })

  it('computes total price without doubling backend ROUND_TRIP prices', () => {
    expect(
      getTransferTotalPrice(
        {
          id: 'rt-1',
          name: 'Skoda Octavia',
          vehicle: 'Седан',
          capacity: 4,
          features: [],
          routeType: 'ROUND_TRIP',
          price: 2800,
        },
        true,
      ),
    ).toBe(2800)

    expect(
      getTransferTotalPrice(
        {
          id: 'ow-1',
          name: 'Skoda Octavia',
          vehicle: 'Седан',
          capacity: 4,
          features: [],
          routeType: 'ONE_WAY',
          price: 1500,
        },
        false,
      ),
    ).toBe(1500)

    expect(
      getTransferTotalPrice(
        {
          id: 'standard',
          name: 'Стандарт',
          vehicle: 'Седан',
          capacity: 3,
          features: [],
          price: 1200,
        },
        true,
      ),
    ).toBe(2400)
  })
})
