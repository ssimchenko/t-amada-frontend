import type {
  CreateBookingStepPayload,
  CreateOrderPayload,
  CustomerContactPayload,
  HotelRoomPayload,
  InsurancePlanCode,
  PassengerPayload,
  PassengerType,
  TransferRouteType,
} from './types'
import type { InsurancePlan } from '@/pages/insurance/insurancePlans'
import { getInsuranceDays } from '@/pages/insurance/insurancePrice'
import { readInsuranceSelection } from '@/pages/insurance/insuranceSelection'
import { getRoomStayTotal, readRoomSelection } from '@/pages/hotel-selection/roomSelection'
import {
  parseBirthDate,
  validateContact,
  validatePassenger,
  type BuyerData,
  type FieldErrors,
  type PassengerData,
} from '@/pages/passenger-details/passengerValidation'
import type { PassengerCategory } from '@/pages/passenger-details/PassengerCard'
import { getTransferTotalPrice } from '@/pages/transfer/transferApiAdapter'
import { readTransferSelection } from '@/pages/transfer/transferSelection'
import {
  getArrivalDate,
  getDefaultPickupTime,
  getDefaultReturnTime,
  readTransferTrip,
} from '@/pages/transfer/transferTrip'
import { readTripPeriod } from '@/shared/tripPeriodData'
import type { BookingTrip } from '@/pages/booking-progress/bookingData'

export function roundHalfUp2(value: number): number {
  if (!Number.isFinite(value)) return 0
  const rounded = Math.round(Number((value * 100).toFixed(6))) / 100
  return Object.is(rounded, -0) ? 0 : rounded
}

export function calculateServiceFee(basePrice: number): number {
  return roundHalfUp2(basePrice * 0.0067)
}

export function formatUtcOffset(offsetMinutes?: number | null): string {
  const totalMinutes =
    typeof offsetMinutes === 'number' && Number.isFinite(offsetMinutes) ? offsetMinutes : 180
  const sign = totalMinutes >= 0 ? '+' : '-'
  const abs = Math.abs(Math.trunc(totalMinutes))
  const hours = String(Math.floor(abs / 60)).padStart(2, '0')
  const minutes = String(abs % 60).padStart(2, '0')
  return `${sign}${hours}:${minutes}`
}

export function toIsoOffsetDateTime(
  date: string | null | undefined,
  time: string | null | undefined,
  offsetMinutes?: number | null,
): string | null {
  if (!date || !time) return null
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null
  return `${date}T${time}:00${formatUtcOffset(offsetMinutes)}`
}

const CATEGORY_TO_TYPE: Record<PassengerCategory, PassengerType> = {
  взрослый: 'ADULT',
  ребёнок: 'CHILD',
  младенец: 'INFANT',
}

export interface StoredPassengerDetails {
  passengers: PassengerData[]
  buyer: BuyerData
}

export type TransferSchedule = {
  outboundDate?: string
  outboundTime?: string
  returnDate?: string
  returnTime?: string
  hotelId?: string
  outboundFlight?: string
  inboundFlight?: string
  departureDate?: string
  flightReturnDate?: string
}

export function readStoredPassengerDetails(): StoredPassengerDetails | null {
  try {
    const raw = JSON.parse(sessionStorage.getItem('passenger-details') || 'null') as {
      passengers?: PassengerData[]
      buyer?: BuyerData
    } | null
    if (!raw || !Array.isArray(raw.passengers) || !raw.buyer) return null
    return { passengers: raw.passengers, buyer: raw.buyer }
  } catch {
    return null
  }
}

export function readTransferSchedule(
  trip: ReturnType<typeof readTransferTrip>,
): TransferSchedule | null {
  try {
    const parsed = JSON.parse(
      sessionStorage.getItem('transfer-schedule') || 'null',
    ) as TransferSchedule | null
    if (!parsed) return null
    const matchesTrip =
      parsed.hotelId === trip.hotel?.id &&
      parsed.outboundFlight === trip.outbound?.id &&
      parsed.inboundFlight === trip.inbound?.id &&
      parsed.departureDate === trip.search?.departureDate &&
      parsed.flightReturnDate === trip.search?.returnDate
    return matchesTrip ? parsed : null
  } catch {
    return null
  }
}

export function getExpectedPassengerCategories(): PassengerCategory[] {
  try {
    const search = JSON.parse(sessionStorage.getItem('trip-search') || 'null') as {
      passengers?: { adults?: number; children?: number; infants?: number }
    } | null
    if (!search?.passengers) return ['взрослый']
    const count = (value: number | undefined) =>
      Number.isInteger(value) && value! > 0 ? Math.min(value!, 10) : 0
    const list: PassengerCategory[] = [
      ...Array<PassengerCategory>(count(search.passengers.adults)).fill('взрослый'),
      ...Array<PassengerCategory>(count(search.passengers.children)).fill('ребёнок'),
      ...Array<PassengerCategory>(count(search.passengers.infants)).fill('младенец'),
    ]
    return list.length ? list : ['взрослый']
  } catch {
    return ['взрослый']
  }
}

function resolveInsurancePlanCode(plan: InsurancePlan): InsurancePlanCode {
  return plan.planType === 'EXTENDED' || plan.id === 'extended' ? 'EXTENDED' : 'BASIC'
}

function calculateDaysInclusive(dates: Array<string | null | undefined>): number | null {
  const timestamps = dates
    .filter((d): d is string => Boolean(d && /^\d{4}-\d{2}-\d{2}$/.test(d)))
    .map((d) => Date.parse(`${d}T00:00:00Z`))
    .filter(Number.isFinite)
  if (!timestamps.length) return null
  return Math.max(
    1,
    Math.round((Math.max(...timestamps) - Math.min(...timestamps)) / 86_400_000) + 1,
  )
}

export function resolveAccurateInsuranceTotal(
  plan: InsurancePlan,
  period: { start: string | null; end: string | null },
  search: ReturnType<typeof readTransferTrip>['search'],
  matchesContext: boolean,
): number | null {
  if (matchesContext && plan.totalPrice != null && Number.isFinite(plan.totalPrice)) {
    return roundHalfUp2(plan.totalPrice)
  }
  const days = getInsuranceDays(period)
  if (days === null) return null
  const adults = search?.passengers?.adults ?? 1
  const children = search?.passengers?.children ?? 0
  return roundHalfUp2(plan.price * days * (adults + 0.7 * children))
}

export interface OrderValidationIssue {
  message: string
  target?: 'passengers' | 'hotel' | 'insurance' | 'transfer' | 'flights'
  fieldErrors?: FieldErrors
}

export interface BuiltTripOrder {
  payload: CreateOrderPayload
  bookingTrip: BookingTrip
  basePrice: number
  serviceFee: number
  totalPrice: number
  passengersCount: number
  buyer: BuyerData
}

export type BuildOrderResult =
  { ok: true; data: BuiltTripOrder } | { ok: false; issues: OrderValidationIssue[] }

function buildFlightSteps(trip: ReturnType<typeof readTransferTrip>): CreateBookingStepPayload[] {
  if (!trip.outbound) return []
  const seats = Math.max(
    1,
    (trip.passengerCounts?.adults ?? 1) + (trip.passengerCounts?.children ?? 0),
  )
  const steps: CreateBookingStepPayload[] = [
    {
      type: 'FLIGHT',
      resourceId: trip.outbound.id,
      flightDirection: 'OUTBOUND',
      departureDate: trip.search?.departureDate ?? undefined,
      arrivalDate: getArrivalDate(trip.search?.departureDate, trip.outbound) || undefined,
      price: roundHalfUp2(trip.outbound.totalPrice ?? trip.outbound.price * seats),
    },
  ]
  if (trip.inbound) {
    steps.push({
      type: 'FLIGHT',
      resourceId: trip.inbound.id,
      flightDirection: 'RETURN',
      departureDate: trip.search?.returnDate ?? undefined,
      arrivalDate: getArrivalDate(trip.search?.returnDate, trip.inbound) || undefined,
      price: roundHalfUp2(trip.inbound.totalPrice ?? trip.inbound.price * seats),
    })
  }
  return steps
}

function buildHotelStep(
  trip: ReturnType<typeof readTransferTrip>,
  checkIn: string | null,
  checkOut: string | null,
  issues: OrderValidationIssue[],
): CreateBookingStepPayload | null {
  if (!trip.hotel || !trip.rooms.length) return null
  if (!checkIn || !checkOut || !trip.nights) {
    issues.push({
      message: 'Укажите корректные даты заезда и выезда для выбранного отеля.',
      target: 'hotel',
    })
    return null
  }
  const rooms: HotelRoomPayload[] = trip.rooms.map(({ room, quantity }) => ({
    roomId: room.id,
    category: room.name,
    tariff: room.freeCancellation ? 'Бесплатная отмена' : 'Стандартный',
    mealType: room.breakfast ? 'BB' : 'RO',
    price: roundHalfUp2(room.totalPrice ?? room.price * (trip.nights ?? 1)),
    quantity,
    cancellationPolicy:
      trip.hotel!.cancellationPolicy ??
      (room.freeCancellation ? 'Бесплатная отмена' : 'Условия отмены уточняйте'),
    stayConditions: [
      room.breakfast ? 'Завтрак включён' : 'Без завтрака',
      room.freeCancellation ? 'Бесплатная отмена' : 'Условия отмены уточняйте',
    ].join(', '),
  }))
  return {
    type: 'HOTEL',
    resourceId: trip.hotel.id,
    checkIn,
    checkOut,
    roomsCount: trip.rooms.reduce((sum, item) => sum + item.quantity, 0),
    rooms,
    price: roundHalfUp2(getRoomStayTotal(trip.rooms, trip.nights)),
  }
}

function buildInsuranceStep(
  trip: ReturnType<typeof readTransferTrip>,
  hotelCheckIn: string | null,
  hotelCheckOut: string | null,
  issues: OrderValidationIssue[],
): CreateBookingStepPayload | null {
  if (!trip.insurance) return null
  const period = readTripPeriod('insurance-period', trip.search)
  const selection = readInsuranceSelection(period, trip.search)
  const insuranceDays = getInsuranceDays(period)
  const price = resolveAccurateInsuranceTotal(
    trip.insurance,
    period,
    trip.search,
    Boolean(selection?.matchesContext),
  )

  if (insuranceDays === null || price === null) {
    issues.push({ message: 'Укажите корректный период действия страховки.', target: 'insurance' })
    return null
  }

  const tripDays = calculateDaysInclusive([
    trip.search?.departureDate,
    getArrivalDate(trip.search?.departureDate, trip.outbound),
    trip.search?.returnDate,
    trip.inbound ? getArrivalDate(trip.search?.returnDate, trip.inbound) : null,
    trip.rooms.length ? hotelCheckIn : null,
    trip.rooms.length ? hotelCheckOut : null,
  ])
  if (tripDays !== null && insuranceDays !== tripDays) {
    issues.push({
      message: `Срок страховки (${insuranceDays} дн.) должен совпадать с длительностью поездки по датам перелёта и отеля (${tripDays} дн.).`,
      target: 'insurance',
    })
    return null
  }

  return {
    type: 'INSURANCE',
    resourceId: trip.insurance.id,
    insurancePlan: resolveInsurancePlanCode(trip.insurance),
    durationDays: tripDays ?? insuranceDays,
    price,
  }
}

function buildTransferStep(
  trip: ReturnType<typeof readTransferTrip>,
  transfer: ReturnType<typeof readTransferSelection>['selection'],
  issues: OrderValidationIssue[],
): CreateBookingStepPayload | null {
  const option = transfer?.option
  if (!option || !transfer || !trip.hotel || !trip.rooms.length) return null

  const schedule = readTransferSchedule(trip)
  const outboundDate =
    schedule?.outboundDate || getArrivalDate(trip.search?.departureDate, trip.outbound)
  const outboundTime = schedule?.outboundTime || getDefaultPickupTime(trip.outbound?.arrival.time)
  const returnDate = schedule?.returnDate || trip.search?.returnDate
  const returnTime = schedule?.returnTime || getDefaultReturnTime(trip.inbound?.departure.time)

  const routeType: TransferRouteType =
    option.routeType ?? (transfer.roundTrip ? 'ROUND_TRIP' : 'ONE_WAY')
  const outboundIso = toIsoOffsetDateTime(
    outboundDate,
    outboundTime,
    trip.outbound?.apiData?.arrivalUtcOffsetMinutes,
  )
  if (!outboundIso) {
    issues.push({
      message: 'Укажите дату и время подачи трансфера из аэропорта.',
      target: 'transfer',
    })
  }

  let returnIso: string | null = null
  if (routeType === 'ROUND_TRIP') {
    returnIso = toIsoOffsetDateTime(
      returnDate,
      returnTime,
      trip.inbound?.apiData?.departureUtcOffsetMinutes,
    )
    if (!returnIso) {
      issues.push({
        message: 'Укажите дату и время обратного трансфера в аэропорт.',
        target: 'transfer',
      })
    } else if (outboundIso && Date.parse(returnIso) <= Date.parse(outboundIso)) {
      issues.push({
        message: 'Время обратного трансфера должно быть позже подачи из аэропорта.',
        target: 'transfer',
      })
    }
  }

  if (!outboundIso || (routeType === 'ROUND_TRIP' && !returnIso)) return null

  return {
    type: 'TRANSFER',
    resourceId: option.id,
    transferRouteType: routeType,
    outboundTime: outboundIso,
    ...(routeType === 'ROUND_TRIP' && returnIso ? { returnTime: returnIso } : {}),
    price: roundHalfUp2(getTransferTotalPrice(option, Boolean(transfer.roundTrip))),
  }
}

function validateAndMapPassengers(
  departureDate: string | null,
  issues: OrderValidationIssue[],
): {
  passengers: PassengerPayload[]
  customerContact: CustomerContactPayload
  buyer: BuyerData
} | null {
  const expected = getExpectedPassengerCategories()
  const stored = readStoredPassengerDetails()
  if (!stored) {
    issues.push({
      message: 'Заполните данные пассажиров и контакты покупателя.',
      target: 'passengers',
    })
    return null
  }

  const counts: Record<string, number> = {}
  const matched = expected.map((category) => {
    const idx = counts[category] || 0
    counts[category] = idx + 1
    return stored.passengers.filter((p) => p.category === category)[idx]
  })
  if (matched.some((p) => !p)) {
    issues.push({ message: 'Заполните данные всех выбранных пассажиров.', target: 'passengers' })
    return null
  }

  const fieldErrors: FieldErrors = Object.assign(
    {},
    ...matched.map((p, idx) => validatePassenger(p!, idx + 1, departureDate)),
    validateContact(stored.buyer),
  )
  const adults = matched.filter((p) => p?.category === 'взрослый').length
  const infants = matched.filter((p) => p?.category === 'младенец').length
  if (adults < 1) {
    issues.push({
      message: 'В заказе должен быть хотя бы один взрослый пассажир.',
      target: 'passengers',
    })
  }
  if (infants > adults) {
    issues.push({
      message: 'Количество младенцев не может превышать количество взрослых.',
      target: 'passengers',
    })
  }
  if (Object.keys(fieldErrors).length > 0) {
    issues.push({
      message: 'Проверьте правильность заполнения данных пассажиров и контактов.',
      target: 'passengers',
      fieldErrors,
    })
  }
  if (issues.some((i) => i.target === 'passengers')) return null

  return {
    passengers: matched.map((p) => ({
      type: CATEGORY_TO_TYPE[p!.category],
      firstName: p!.name.trim(),
      lastName: p!.surname.trim(),
      birthDate: parseBirthDate(p!.birthDate)!,
      citizenship: p!.citizenship.trim(),
      documentType: p!.document.trim(),
      documentNumber: p!.documentNumber.trim(),
    })),
    customerContact: { phone: stored.buyer.phone.trim(), email: stored.buyer.email.trim() },
    buyer: stored.buyer,
  }
}

export function buildTripOrder(): BuildOrderResult {
  const issues: OrderValidationIssue[] = []
  const trip = readTransferTrip()
  if (!trip.outbound) {
    issues.push({ message: 'Выберите рейс туда перед оформлением заказа.', target: 'flights' })
  }

  const roomSelection = readRoomSelection()
  const hotelPeriod = readTripPeriod('hotel-period', trip.search)
  const checkIn = roomSelection?.checkIn ?? hotelPeriod.start
  const checkOut = roomSelection?.checkOut ?? hotelPeriod.end

  const flightKey = JSON.stringify([
    trip.outbound?.id,
    trip.inbound?.id,
    trip.search?.departureDate,
    trip.search?.returnDate,
  ])
  const transfer = readTransferSelection(trip.hotel?.id, trip.passengers, flightKey).selection

  const bookings = [
    ...buildFlightSteps(trip),
    buildHotelStep(trip, checkIn, checkOut, issues),
    buildInsuranceStep(trip, checkIn, checkOut, issues),
    buildTransferStep(trip, transfer, issues),
  ].filter((step): step is CreateBookingStepPayload => step !== null)

  const mappedPassengers = validateAndMapPassengers(trip.search?.departureDate ?? null, issues)
  if (issues.length > 0 || !trip.outbound || !mappedPassengers) {
    return { ok: false, issues }
  }

  const basePrice = roundHalfUp2(bookings.reduce((sum, step) => sum + (step.price ?? 0), 0))
  const serviceFee = calculateServiceFee(basePrice)
  const totalPrice = roundHalfUp2(basePrice + serviceFee)

  return {
    ok: true,
    data: {
      payload: {
        bookings,
        passengers: mappedPassengers.passengers,
        customerContact: mappedPassengers.customerContact,
      },
      bookingTrip: {
        origin: trip.outbound.departure.city,
        destination: trip.outbound.arrival.city,
        departureDate: trip.search?.departureDate ?? null,
        returnDate: trip.search?.isOneWay ? null : (trip.search?.returnDate ?? null),
        passengers: trip.passengers,
        passengerCounts: trip.passengerCounts ?? undefined,
        outbound: trip.outbound,
        inbound: trip.inbound,
        hotelName: trip.hotel && trip.rooms.length ? trip.hotel.name : undefined,
        insuranceName: trip.insurance?.name,
        transferName: transfer?.option?.name,
        transferRoundTrip: transfer?.roundTrip,
      },
      basePrice,
      serviceFee,
      totalPrice,
      passengersCount: mappedPassengers.passengers.length,
      buyer: mappedPassengers.buyer,
    },
  }
}
