export type FlightCity = {
  name: string
  country: string
}

export type FlightCitiesParams = {
  query?: string
  limit?: number
}

export type FlightStop = {
  airport: string
  city?: string
  waitMinutes: number
  utcOffsetMinutes: number
}

export type BackendFlightClass = 'ECONOMY' | 'BUSINESS'

export type FlightDto = {
  id: string
  flightNumber: string
  airlineCode: string
  airlineName: string
  departureCity: string
  arrivalCity: string
  departureAirport: string
  arrivalAirport: string
  departureTime: string
  arrivalTime: string
  durationMinutes: number
  departureUtcOffsetMinutes: number
  arrivalUtcOffsetMinutes: number
  arrivalDayOffset?: number
  stopsCount: number
  stops?: FlightStop[]
  segmentMinutes?: number[]
  hasBaggage: boolean
  baggageWeightKg?: number | null
  flightClass: BackendFlightClass
  flightType?: string | null
  availableSeats: number
  price: string
  totalPrice: string
}

export type SearchFlightsParams = {
  origin?: string
  destination?: string
  date?: string
  flightClass?: BackendFlightClass
  airlines?: string[]
  hasBaggage?: boolean
  stops?: 'all' | 'direct' | 'with-stops'
  maxStops?: number
  minPrice?: number
  maxPrice?: number
  sortBy?: 'price_asc' | 'price_desc' | 'default'
  flightNumber?: string
  minSeats?: number
  adultsCount?: number
  childrenCount?: number
  infantsCount?: number
}
