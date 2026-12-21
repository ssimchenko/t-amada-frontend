import type { OrderDto, OrderStatus } from '@/entities/order'
import type { Flight } from '@/pages/flight-selection/types'

export type BookingService = { id: string; name: string; price: number }
export type BookingTrip = {
  origin: string
  destination: string
  departureDate: string | null
  returnDate: string | null
  passengers: number
  passengerCounts?: { adults: number; children: number; infants: number }
  outbound?: Flight
  inbound?: Flight
  hotelName?: string
  insuranceName?: string
  transferName?: string
  transferRoundTrip?: boolean
}

export type StoredBooking = {
  orderId: string
  startedAt: number
  trip?: BookingTrip
  order?: OrderDto
}

const ACTIVE_ORDER_KEY = 'active-order'
const BOOKINGS_KEY = 'trip-booking-history'

export function readOrderIdFromLocation(): string | null {
  if (typeof window === 'undefined') return null
  try {
    const id = new URLSearchParams(window.location.search).get('orderId')
    return id && id.trim() ? id.trim() : null
  } catch {
    return null
  }
}

export function readActiveOrder(): StoredBooking | null {
  try {
    const raw = JSON.parse(
      sessionStorage.getItem(ACTIVE_ORDER_KEY) || 'null',
    ) as StoredBooking | null
    if (raw && typeof raw.orderId === 'string' && raw.orderId.trim()) {
      return raw
    }
    return null
  } catch {
    return null
  }
}

export function setActiveOrder(record: StoredBooking): void {
  try {
    sessionStorage.setItem(ACTIVE_ORDER_KEY, JSON.stringify(record))
  } catch {
    // Ignore storage restrictions.
  }
}

export function resolveActiveOrderId(): string | null {
  const fromUrl = readOrderIdFromLocation()
  if (fromUrl) return fromUrl
  return readActiveOrder()?.orderId ?? null
}

export function readStoredBookings(): StoredBooking[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(BOOKINGS_KEY) || '[]')
    if (!Array.isArray(value)) return []
    return value
      .filter(
        (item): item is StoredBooking =>
          item !== null &&
          typeof item === 'object' &&
          typeof item.orderId === 'string' &&
          item.orderId.trim().length > 0 &&
          Number.isFinite(item.startedAt),
      )
      .sort((a, b) => b.startedAt - a.startedAt)
  } catch {
    return []
  }
}

export function readStoredBookingById(orderId: string | null | undefined): StoredBooking | null {
  if (!orderId) return null
  const active = readActiveOrder()
  if (active?.orderId === orderId) return active
  return readStoredBookings().find((item) => item.orderId === orderId) ?? null
}

export function saveStoredBooking(record: StoredBooking): void {
  setActiveOrder(record)
  try {
    const existing = readStoredBookings().filter((item) => item.orderId !== record.orderId)
    localStorage.setItem(BOOKINGS_KEY, JSON.stringify([record, ...existing]))
  } catch {
    // Active order remains available in sessionStorage.
  }
}

export function updateStoredOrderSnapshot(order: OrderDto): void {
  const existing = readStoredBookingById(order.id)
  const startedAt = existing?.startedAt ?? (Date.parse(order.createdAt) || Date.now())
  saveStoredBooking({
    orderId: order.id,
    startedAt,
    ...(existing?.trip ? { trip: existing.trip } : {}),
    order,
  })
}

export type TripDisplayStatus =
  'pending' | 'awaiting_confirmation' | 'success' | 'failed' | 'cancelling' | 'cancelled'

export function mapOrderStatusToDisplay(status: OrderStatus | undefined): TripDisplayStatus {
  switch (status) {
    case 'COMPLETED':
      return 'success'
    case 'CANCELLED':
      return 'cancelled'
    case 'CANCELLING':
      return 'cancelling'
    case 'FAILED':
      return 'failed'
    case 'AWAITING_USER_CONFIRMATION':
      return 'awaiting_confirmation'
    case 'NEW':
    case 'PROCESSING':
    default:
      return 'pending'
  }
}

export function getRouteForOrderStatus(
  status: OrderStatus | undefined,
): '/booking' | '/booking/success' | '/booking/cancelled' {
  if (status === 'COMPLETED') return '/booking/success'
  if (status === 'CANCELLED') return '/booking/cancelled'
  return '/booking'
}

export const SERVICE_TYPE_NAMES: Record<string, string> = {
  FLIGHT: 'Авиабилет',
  HOTEL: 'Отель',
  INSURANCE: 'Страховка',
  TRANSFER: 'Трансфер',
}

export function formatOrderCode(orderId: string): string {
  return orderId.slice(0, 8).toUpperCase()
}

export function getStepDisplayName(
  type: string,
  flightDirection?: 'OUTBOUND' | 'RETURN' | null,
  hasMultipleFlights = false,
): string {
  if (type === 'FLIGHT' && hasMultipleFlights) {
    return flightDirection === 'RETURN' ? 'Авиабилет обратно' : 'Авиабилет туда'
  }
  return SERVICE_TYPE_NAMES[type] ?? type
}
