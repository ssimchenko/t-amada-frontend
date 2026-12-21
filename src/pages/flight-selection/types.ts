import type { FlightDto } from '@/entities/flight'

export type FlightPoint = {
  city: string
  airport: string
  time: string
}

export type FlightStop = {
  airport: string
  duration: string
  city?: string
  waitMinutes?: number
  utcOffsetMinutes?: number
}

export type Flight = {
  apiData?: FlightDto
  id: string
  airline: string
  code: string
  departure: FlightPoint
  arrival: FlightPoint
  duration: string
  stops: FlightStop[]
  segmentMinutes?: number[]
  departureUtcOffsetMinutes?: number
  arrivalDayOffset?: number
  baggage: string
  travelClass: 'economy' | 'business'
  totalPrice?: number
  price: number
}
