import { beforeEach, describe, expect, it } from 'vitest'
import { buildTripOrder, calculateServiceFee, roundHalfUp2 } from './orderBuilder'
import formatPrice from '@/pages/flight-selection/formatPrice'

const FLIGHT_OUT_ID = '10000000-0000-4000-8000-000000000001'
const FLIGHT_IN_ID = '10000000-0000-4000-8000-000000000002'
const HOTEL_ID = '20000000-0000-4000-8000-000000000001'
const ROOM_ID = '20000000-0000-4000-8000-000000000011'
const INSURANCE_ID = '30000000-0000-4000-8000-000000000001'
const TRANSFER_ID = '40000000-0000-4000-8000-000000000001'

function seedFullTrip() {
  sessionStorage.setItem(
    'trip-search',
    JSON.stringify({
      origin: 'Москва',
      destination: 'Сочи',
      departureDate: '2026-12-20',
      returnDate: '2026-12-25',
      isOneWay: false,
      passengers: { adults: 1, children: 1, infants: 0 },
    }),
  )
  sessionStorage.setItem(
    'selected-flights',
    JSON.stringify({
      outbound: FLIGHT_OUT_ID,
      return: FLIGHT_IN_ID,
      outboundFlight: {
        id: FLIGHT_OUT_ID,
        airline: 'Аэрофлот',
        code: 'SU',
        departure: { city: 'Москва', airport: 'SVO', time: '10:00' },
        arrival: { city: 'Сочи', airport: 'AER', time: '13:30' },
        duration: '3 ч 30 мин',
        stops: [],
        baggage: '23 кг',
        travelClass: 'economy',
        price: 10000,
        totalPrice: 17000,
        apiData: { arrivalUtcOffsetMinutes: 180 },
      },
      returnFlight: {
        id: FLIGHT_IN_ID,
        airline: 'Аэрофлот',
        code: 'SU',
        departure: { city: 'Сочи', airport: 'AER', time: '15:00' },
        arrival: { city: 'Москва', airport: 'SVO', time: '18:30' },
        duration: '3 ч 30 мин',
        stops: [],
        baggage: '23 кг',
        travelClass: 'economy',
        price: 10000,
        totalPrice: 17000,
        apiData: { departureUtcOffsetMinutes: 180 },
      },
    }),
  )
  sessionStorage.setItem(
    'selected-room',
    JSON.stringify({
      hotelId: HOTEL_ID,
      checkIn: '2026-12-20',
      checkOut: '2026-12-25',
      hotel: {
        id: HOTEL_ID,
        name: 'Pullman Sochi',
        address: 'Сочи, ул. Орджоникидзе, 11А',
        city: 'Сочи',
        stars: 5,
        description: 'Сочи',
        details: 'Отель',
        amenities: ['Wi-Fi'],
        price: 7000,
        breakfast: true,
        freeCancellation: true,
        cancellationPolicy: 'Бесплатная отмена за 24 часа',
        image: '',
      },
      rooms: [
        {
          roomId: ROOM_ID,
          quantity: 1,
          room: {
            id: ROOM_ID,
            name: 'Стандарт',
            capacity: 2,
            category: 'standard',
            amenities: [],
            price: 7000,
            totalPrice: 35000,
            breakfast: true,
            freeCancellation: true,
          },
        },
      ],
    }),
  )
  sessionStorage.setItem(
    'selected-insurance',
    JSON.stringify({
      planId: INSURANCE_ID,
      periodKey: JSON.stringify(['2026-12-20', '2026-12-25']),
      passengersKey: JSON.stringify([1, 1, 0]),
      plan: {
        id: INSURANCE_ID,
        name: 'Базовая защита',
        planType: 'BASIC',
        medicalLimit: 600000,
        price: 75,
        totalPrice: 765,
        coverage: ['Врач'],
        detailsCoverage: ['Врач'],
        description: '',
      },
    }),
  )
  sessionStorage.setItem(
    'selected-transfer',
    JSON.stringify({
      optionId: TRANSFER_ID,
      hotelId: HOTEL_ID,
      roundTrip: true,
      flightKey: JSON.stringify([FLIGHT_OUT_ID, FLIGHT_IN_ID, '2026-12-20', '2026-12-25']),
      option: {
        id: TRANSFER_ID,
        name: 'Комфорт',
        vehicle: 'Седан',
        capacity: 4,
        features: [],
        routeType: 'ROUND_TRIP',
        price: 3565,
      },
    }),
  )
  sessionStorage.setItem(
    'transfer-schedule',
    JSON.stringify({
      hotelId: HOTEL_ID,
      outboundFlight: FLIGHT_OUT_ID,
      inboundFlight: FLIGHT_IN_ID,
      departureDate: '2026-12-20',
      flightReturnDate: '2026-12-25',
      outboundDate: '2026-12-20',
      outboundTime: '15:00',
      returnDate: '2026-12-25',
      returnTime: '11:00',
    }),
  )
  sessionStorage.setItem(
    'passenger-details',
    JSON.stringify({
      passengers: [
        {
          category: 'взрослый',
          surname: 'Иванов',
          name: 'Иван',
          birthDate: '15.05.1990',
          citizenship: 'Россия',
          document: 'Паспорт РФ',
          documentNumber: '4510 123456',
        },
        {
          category: 'ребёнок',
          surname: 'Иванова',
          name: 'Анна',
          birthDate: '20.08.2018',
          citizenship: 'Россия',
          document: 'Свидетельство о рождении РФ',
          documentNumber: 'II-АБ 654321',
        },
      ],
      buyer: {
        phone: '+7 999 123-45-67',
        email: 'ivanov@example.ru',
      },
    }),
  )
}

describe('orderBuilder & HALF_UP pricing', () => {
  beforeEach(() => {
    sessionStorage.clear()
  })

  it('rounds serviceFee HALF_UP to 2 decimal places like orchestrator', () => {
    expect(calculateServiceFee(73330)).toBe(491.31)
    expect(roundHalfUp2(73330 + 491.31)).toBe(73821.31)
    expect(calculateServiceFee(24880)).toBe(166.7)
    expect(formatPrice(166.7)).toBe('166,70 ₽')
    expect(formatPrice(25047)).toBe('25 047 ₽')
  })

  it('builds complete CreateOrderPayload with flights, hotel rooms, insurance, transfer, passengers and contacts', () => {
    seedFullTrip()
    const result = buildTripOrder()
    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.data.basePrice).toBe(73330)
    expect(result.data.serviceFee).toBe(491.31)
    expect(result.data.totalPrice).toBe(73821.31)

    const { bookings, passengers, customerContact } = result.data.payload
    expect(bookings).toHaveLength(5)
    expect(bookings[0]).toMatchObject({
      type: 'FLIGHT',
      resourceId: FLIGHT_OUT_ID,
      flightDirection: 'OUTBOUND',
      departureDate: '2026-12-20',
      arrivalDate: '2026-12-20',
      price: 17000,
    })
    expect(bookings[1]).toMatchObject({
      type: 'FLIGHT',
      resourceId: FLIGHT_IN_ID,
      flightDirection: 'RETURN',
      departureDate: '2026-12-25',
      arrivalDate: '2026-12-25',
      price: 17000,
    })
    expect(bookings[2]).toMatchObject({
      type: 'HOTEL',
      resourceId: HOTEL_ID,
      checkIn: '2026-12-20',
      checkOut: '2026-12-25',
      roomsCount: 1,
      price: 35000,
      rooms: [
        {
          roomId: ROOM_ID,
          category: 'Стандарт',
          mealType: 'BB',
          price: 35000,
          quantity: 1,
        },
      ],
    })
    expect(bookings[3]).toMatchObject({
      type: 'INSURANCE',
      resourceId: INSURANCE_ID,
      insurancePlan: 'BASIC',
      durationDays: 6,
      price: 765,
    })
    expect(bookings[4]).toMatchObject({
      type: 'TRANSFER',
      resourceId: TRANSFER_ID,
      transferRouteType: 'ROUND_TRIP',
      outboundTime: '2026-12-20T15:00:00+03:00',
      returnTime: '2026-12-25T11:00:00+03:00',
      price: 3565,
    })

    expect(passengers).toEqual([
      {
        type: 'ADULT',
        firstName: 'Иван',
        lastName: 'Иванов',
        birthDate: '1990-05-15',
        citizenship: 'Россия',
        documentType: 'Паспорт РФ',
        documentNumber: '4510 123456',
      },
      {
        type: 'CHILD',
        firstName: 'Анна',
        lastName: 'Иванова',
        birthDate: '2018-08-20',
        citizenship: 'Россия',
        documentType: 'Свидетельство о рождении РФ',
        documentNumber: 'II-АБ 654321',
      },
    ])
    expect(customerContact).toEqual({
      phone: '+7 999 123-45-67',
      email: 'ivanov@example.ru',
    })
  })

  it('rejects submission when passengers or transfer times are invalid', () => {
    seedFullTrip()
    sessionStorage.removeItem('passenger-details')
    sessionStorage.setItem(
      'transfer-schedule',
      JSON.stringify({
        hotelId: HOTEL_ID,
        outboundFlight: FLIGHT_OUT_ID,
        inboundFlight: FLIGHT_IN_ID,
        departureDate: '2026-12-20',
        flightReturnDate: '2026-12-25',
        outboundDate: '2026-12-25',
        outboundTime: '15:00',
        returnDate: '2026-12-25',
        returnTime: '11:00',
      }),
    )

    const result = buildTripOrder()
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.issues.some((i) => i.target === 'passengers')).toBe(true)
    expect(result.issues.some((i) => i.target === 'transfer')).toBe(true)
  })
})
