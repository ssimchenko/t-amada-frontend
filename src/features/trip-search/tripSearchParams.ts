import type { SearchFlightsParams } from '@/entities/flight'
import type { PassengerSelection } from './PassengerSelector'
import { getMoscowToday } from './moscowDate'

export type TripTravelClass = PassengerSelection['travelClass']

export type TripSearchData = {
  origin: string
  destination: string
  departureDate: string | null
  returnDate: string | null
  isOneWay: boolean
  passengers: PassengerSelection
}

export type FlightsRouteSearchParams = {
  origin?: string
  destination?: string
  departureDate?: string
  returnDate?: string
  isOneWay?: boolean
  adults?: number
  children?: number
  infants?: number
  travelClass?: TripTravelClass
}

export const DEFAULT_PASSENGERS: PassengerSelection = {
  adults: 2,
  children: 0,
  infants: 0,
  travelClass: 'economy',
}

const MAX_PASSENGERS = 10
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const TRIP_SEARCH_SESSION_KEY = 'trip-search'
const LAST_SEARCH_STORAGE_KEY = 'last-trip-search'
const DOWNSTREAM_SESSION_KEYS = [
  'selected-flights',
  'selected-room',
  'selected-hotel',
  'selected-insurance',
  'hotel-period',
  'insurance-period',
  'selected-transfer',
  'transfer-schedule',
  'transfer-removed-notice',
] as const

export function parseSearchDate(value: string | null | undefined): Date | null {
  if (!value || !ISO_DATE_RE.test(value)) return null
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  const isValid =
    date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
  return isValid ? date : null
}

export function serializeSearchDate(date: Date | null): string | null {
  if (!date || Number.isNaN(date.getTime())) return null
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value)
  return Number.isInteger(num) ? Math.min(Math.max(num, min), max) : fallback
}

export function sanitizePassengerSelection(raw: unknown): PassengerSelection {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PASSENGERS }
  const source = raw as Partial<Record<keyof PassengerSelection, unknown>>
  const adults = clampInt(source.adults, 1, MAX_PASSENGERS, DEFAULT_PASSENGERS.adults)
  const children = clampInt(source.children, 0, MAX_PASSENGERS - adults, 0)
  const infants = clampInt(
    source.infants,
    0,
    Math.min(adults, MAX_PASSENGERS - adults - children),
    0,
  )
  return {
    adults,
    children,
    infants,
    travelClass: source.travelClass === 'business' ? 'business' : 'economy',
  }
}

export function readSavedTripSearch(options?: { allowPastDates?: boolean }): TripSearchData | null {
  try {
    const raw =
      sessionStorage.getItem(TRIP_SEARCH_SESSION_KEY) ??
      localStorage.getItem(LAST_SEARCH_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<TripSearchData> | null
    if (!parsed || typeof parsed !== 'object') return null

    const today = getMoscowToday()
    const departure = parseSearchDate(parsed.departureDate)
    const isDepartureValid = Boolean(departure && (options?.allowPastDates || departure >= today))
    const validDeparture = isDepartureValid ? serializeSearchDate(departure) : null
    const ret = parseSearchDate(parsed.returnDate)
    const validReturn = validDeparture && ret && ret >= departure! ? serializeSearchDate(ret) : null

    return {
      origin: typeof parsed.origin === 'string' ? parsed.origin.trim() : '',
      destination: typeof parsed.destination === 'string' ? parsed.destination.trim() : '',
      departureDate: validDeparture,
      returnDate: parsed.isOneWay ? null : validReturn,
      isOneWay: Boolean(parsed.isOneWay),
      passengers: sanitizePassengerSelection(parsed.passengers),
    }
  } catch {
    return null
  }
}

function buildFlightLegParams(
  origin: string,
  destination: string,
  date: string | undefined,
  passengers: PassengerSelection,
): SearchFlightsParams {
  return {
    origin,
    destination,
    date,
    flightClass: passengers.travelClass === 'business' ? 'BUSINESS' : 'ECONOMY',
    adultsCount: passengers.adults,
    childrenCount: passengers.children,
    infantsCount: passengers.infants,
  }
}

export function toOutboundFlightSearchParams(search: TripSearchData): SearchFlightsParams {
  return buildFlightLegParams(
    search.origin,
    search.destination,
    search.departureDate ?? undefined,
    search.passengers,
  )
}

export function toReturnFlightSearchParams(search: TripSearchData): SearchFlightsParams | null {
  if (search.isOneWay || !search.returnDate) return null
  return buildFlightLegParams(
    search.destination,
    search.origin,
    search.returnDate,
    search.passengers,
  )
}

export function toFlightsRouteSearch(search: TripSearchData): FlightsRouteSearchParams {
  return {
    origin: search.origin,
    destination: search.destination,
    departureDate: search.departureDate ?? undefined,
    returnDate: search.isOneWay ? undefined : (search.returnDate ?? undefined),
    isOneWay: search.isOneWay,
    adults: search.passengers.adults,
    children: search.passengers.children,
    infants: search.passengers.infants,
    travelClass: search.passengers.travelClass,
  }
}

function parseOptionalInt(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isInteger(value)) return value
  if (typeof value === 'string' && /^\d+$/.test(value)) return Number(value)
  return undefined
}

function parseOptionalStr(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

export function validateFlightsRouteSearch(raw: Record<string, unknown>): FlightsRouteSearchParams {
  const departureDate = parseOptionalStr(raw.departureDate)
  const returnDate = parseOptionalStr(raw.returnDate)
  const result: FlightsRouteSearchParams = {
    origin: parseOptionalStr(raw.origin),
    destination: parseOptionalStr(raw.destination),
    departureDate: departureDate && parseSearchDate(departureDate) ? departureDate : undefined,
    returnDate: returnDate && parseSearchDate(returnDate) ? returnDate : undefined,
    isOneWay:
      raw.isOneWay === true || raw.isOneWay === 'true'
        ? true
        : raw.isOneWay === false || raw.isOneWay === 'false'
          ? false
          : undefined,
    adults: parseOptionalInt(raw.adults),
    children: parseOptionalInt(raw.children),
    infants: parseOptionalInt(raw.infants),
    travelClass:
      raw.travelClass === 'business'
        ? 'business'
        : raw.travelClass === 'economy'
          ? 'economy'
          : undefined,
  }
  return Object.fromEntries(
    Object.entries(result).filter(([, value]) => value !== undefined),
  ) as FlightsRouteSearchParams
}

export function routeSearchToTripSearch(
  routeSearch: FlightsRouteSearchParams,
): TripSearchData | null {
  if (!routeSearch.origin || !routeSearch.destination) return null
  const isOneWay = Boolean(routeSearch.isOneWay)
  return {
    origin: routeSearch.origin,
    destination: routeSearch.destination,
    departureDate: routeSearch.departureDate ?? null,
    returnDate: isOneWay ? null : (routeSearch.returnDate ?? null),
    isOneWay,
    passengers: sanitizePassengerSelection({
      adults: routeSearch.adults ?? DEFAULT_PASSENGERS.adults,
      children: routeSearch.children ?? DEFAULT_PASSENGERS.children,
      infants: routeSearch.infants ?? DEFAULT_PASSENGERS.infants,
      travelClass: routeSearch.travelClass ?? DEFAULT_PASSENGERS.travelClass,
    }),
  }
}

export function saveTripSearchToSession(search: TripSearchData): void {
  const serialized = JSON.stringify(search)
  sessionStorage.setItem(TRIP_SEARCH_SESSION_KEY, serialized)
  for (const key of DOWNSTREAM_SESSION_KEYS) {
    sessionStorage.removeItem(key)
  }
  try {
    localStorage.setItem(LAST_SEARCH_STORAGE_KEY, serialized)
    localStorage.removeItem('trip-planning-draft')
  } catch {
    // Keep current tab search in sessionStorage if localStorage is unavailable.
  }
}
