import { Link, useNavigate } from '@tanstack/react-router'
import { useRef, useState } from 'react'
import {
  buildTripOrder,
  calculateServiceFee,
  readStoredPassengerDetails,
  readTransferSchedule,
  resolveAccurateInsuranceTotal,
  roundHalfUp2,
  useCreateOrderMutation,
  type OrderDto,
  type OrderValidationIssue,
} from '@/entities/order'
import { readInsuranceSelection } from '@/pages/insurance/insuranceSelection'
import { saveStoredBooking } from '@/pages/booking-progress/bookingData'
import formatPrice from '@/pages/flight-selection/formatPrice'
import type { Flight } from '@/pages/flight-selection/types'
import { getRoomStayTotal } from '@/pages/hotel-selection/roomSelection'
import { getTripFlightPrice } from '@/pages/hotel-selection/tripFlightPrice'
import { clearDraft } from '@/pages/my-trips/tripDraft'
import { getTransferTotalPrice } from '@/pages/transfer/transferApiAdapter'
import { readTransferSelection } from '@/pages/transfer/transferSelection'
import {
  formatTransferDate,
  getArrivalDate,
  getDefaultPickupTime,
  getDefaultReturnTime,
  readTransferTrip,
} from '@/pages/transfer/transferTrip'
import { orderErrors } from './orderErrors'
import { apiRequest, createRequestId } from '@/shared/api'
import { readTripPeriod } from '@/shared/tripPeriodData'
import {
  FlightPriceRow,
  HotelRoomsPriceRow,
  InsurancePriceRow,
  TransferPriceRow,
} from '@/shared/TripPriceRows'

function FlightInfo({ flight, date }: { flight: Flight; date?: string | null }) {
  const arrivalDate = getArrivalDate(date, flight)
  return (
    <div className="mt-2">
      <p className="font-semibold">
        {flight.departure.city} → {flight.arrival.city}
      </p>
      <p className="text-text-secondary">
        {formatTransferDate(date)} · {flight.departure.time} –{' '}
        {arrivalDate && arrivalDate !== date ? `${formatTransferDate(arrivalDate)} · ` : ''}
        {flight.arrival.time}
      </p>
      <p className="text-text-secondary">
        {flight.airline} · {flight.code} ·{' '}
        {flight.stops.length ? `пересадок: ${flight.stops.length}` : 'прямой рейс'}
      </p>
      <p className="text-text-secondary">
        {flight.travelClass === 'economy' ? 'Эконом' : 'Бизнес'} · {flight.baggage}
      </p>
    </div>
  )
}

const TARGET_ROUTES: Record<
  NonNullable<OrderValidationIssue['target']>,
  { to: string; label: string }
> = {
  passengers: { to: '/passengers', label: 'Заполнить данные пассажиров' },
  flights: { to: '/flights', label: 'Выбрать перелёт' },
  hotel: { to: '/hotels', label: 'Проверить отель и даты' },
  insurance: { to: '/insurance', label: 'Проверить страховку' },
  transfer: { to: '/transfer', label: 'Проверить трансфер' },
}

function TripReviewPage() {
  const navigate = useNavigate()
  const createOrderMutation = useCreateOrderMutation()
  const [validationIssues, setValidationIssues] = useState<OrderValidationIssue[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const errorBoxRef = useRef<HTMLDivElement>(null)
  const idempotencyRef = useRef<{ fingerprint: string; key: string } | null>(null)

  const trip = readTransferTrip()
  const storedPassengers = readStoredPassengerDetails()
  const flightKey = JSON.stringify([
    trip.outbound?.id,
    trip.inbound?.id,
    trip.search?.departureDate,
    trip.search?.returnDate,
  ])
  const transfer = readTransferSelection(trip.hotel?.id, trip.passengers, flightKey).selection
  const option = transfer?.option
  const transferTotal = option
    ? roundHalfUp2(getTransferTotalPrice(option, Boolean(transfer?.roundTrip)))
    : 0
  const hotelPeriod = readTripPeriod('hotel-period', trip.search)
  const insurancePeriod = readTripPeriod('insurance-period', trip.search)
  const insuranceSelection = readInsuranceSelection(insurancePeriod, trip.search)

  const insuranceTotal = trip.insurance
    ? resolveAccurateInsuranceTotal(
        trip.insurance,
        insurancePeriod,
        trip.search,
        Boolean(insuranceSelection?.matchesContext),
      )
    : null

  const schedule = readTransferSchedule(trip)
  const outboundDate =
    schedule?.outboundDate || getArrivalDate(trip.search?.departureDate, trip.outbound)
  const outboundTime = schedule?.outboundTime || getDefaultPickupTime(trip.outbound?.arrival.time)
  const returnDate = schedule?.returnDate || trip.search?.returnDate
  const returnTime = schedule?.returnTime || getDefaultReturnTime(trip.inbound?.departure.time)

  const subtotal = roundHalfUp2(
    getTripFlightPrice() +
      getRoomStayTotal(trip.rooms, trip.nights) +
      (insuranceTotal ?? 0) +
      transferTotal,
  )
  const serviceFee = calculateServiceFee(subtotal)
  const total = roundHalfUp2(subtotal + serviceFee)
  const hasIncompleteHotel =
    (trip.rooms.length > 0 && !trip.nights) || Boolean(trip.insurance && insuranceTotal === null)
  const totalLabel = hasIncompleteHotel ? 'Укажите даты' : formatPrice(total)

  function focusErrorSummary() {
    window.setTimeout(() => errorBoxRef.current?.focus(), 0)
  }

  async function startBooking() {
    if (isSubmitting) return

    const built = buildTripOrder()
    if (!built.ok) {
      setValidationIssues(built.issues)
      focusErrorSummary()
      return
    }

    setValidationIssues([])
    setIsSubmitting(true)

    const fingerprint = JSON.stringify(built.data.payload)
    if (!idempotencyRef.current || idempotencyRef.current.fingerprint !== fingerprint) {
      idempotencyRef.current = {
        fingerprint,
        key: createRequestId(),
      }
    }

    try {
      const created = await createOrderMutation.mutateAsync({
        payload: built.data.payload,
        idempotencyKey: idempotencyRef.current.key,
      })

      saveStoredBooking({
        orderId: created.id,
        startedAt: Date.now(),
        trip: built.data.bookingTrip,
        order: created,
      })
      clearDraft()

      try {
        const started = await apiRequest<OrderDto>(
          `/api/v1/orders/${encodeURIComponent(created.id)}/start-async`,
          { method: 'POST' },
        )
        saveStoredBooking({
          orderId: created.id,
          startedAt: Date.now(),
          trip: built.data.bookingTrip,
          order: started,
        })
      } catch {
        // The booking screen can still recover/start a NEW order by orderId.
      }

      void navigate({
        to: '/booking',
        search: { orderId: created.id },
      })
    } catch (error) {
      setValidationIssues(orderErrors(error, built.data.payload))
      focusErrorSummary()
    } finally {
      setIsSubmitting(false)
    }
  }

  const editClass =
    'shrink-0 text-sm font-semibold underline hover:text-text-secondary focus-visible:outline-2 focus-visible:outline-offset-2'
  const cardClass = 'rounded-2xl border border-[#e1e4e8] bg-white p-4 md:p-5'
  const hasErrors = validationIssues.length > 0

  return (
    <section className="relative isolate min-h-[calc(100vh-80px)] pt-6 pb-28 md:pt-8 md:pb-10 lg:pt-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-1/2 -z-10 w-screen -translate-x-1/2 bg-[linear-gradient(to_bottom,white_0%,rgba(255,255,255,0.96)_18%,rgba(255,255,255,0.85)_50%,rgba(255,255,255,0.68)_100%),url('/trip-landscape.webp')] bg-cover bg-bottom bg-no-repeat"
      />
      <Link
        to="/passengers"
        className="mb-4 inline-flex h-10 items-center rounded-xl border border-[#cfd3d8] px-4 text-sm font-semibold hover:bg-[#f5f6f7]"
      >
        Назад
      </Link>
      <header className="rounded-2xl bg-[radial-gradient(circle_at_90%_0%,rgb(255_221_45_/_22%),transparent_42%),linear-gradient(120deg,#fffdf8,#fff9e4)] p-4 md:p-6">
        <h1 className="text-[22px] leading-7 font-semibold md:text-[28px] md:leading-9 lg:text-[34px] lg:leading-10">
          Проверьте поездку
        </h1>
        <p className="mt-2 text-sm leading-5 text-text-secondary">
          Нажмите «Изменить», чтобы вернуться к нужному этапу. Остальные выбранные услуги
          сохранятся, если не зависят от изменённых данных.
        </p>
      </header>
      {hasErrors && (
        <div
          ref={errorBoxRef}
          tabIndex={-1}
          role="alert"
          aria-live="assertive"
          className="mt-4 rounded-2xl border border-[#f5c2bf] bg-[#fff5f4] p-4 text-sm text-[#8a1f17] focus:outline-2 focus:outline-offset-2 focus:outline-[#bd291f]"
        >
          <p className="font-semibold">Не удалось отправить заказ в бронирование</p>
          {validationIssues.length > 0 && (
            <ul className="mt-2 space-y-1.5">
              {validationIssues.map((issue, idx) => {
                const route = issue.target ? TARGET_ROUTES[issue.target] : null
                return (
                  <li key={`${issue.message}-${idx}`} className="flex flex-wrap items-center gap-2">
                    <span>{issue.message}</span>
                    {route && (
                      <Link
                        to={route.to}
                        state={{ passengerErrors: issue.fieldErrors }}
                        className="font-semibold underline hover:text-[#5c120d]"
                      >
                        {route.label}
                      </Link>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_330px] lg:items-start">
        <div className="space-y-3">
          {trip.outbound && (
            <article className={cardClass}>
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-lg font-semibold">Авиабилеты</h2>
                <Link to="/flights" className={editClass}>
                  Изменить
                </Link>
              </div>
              <div className="text-sm leading-6">
                <FlightInfo flight={trip.outbound} date={trip.search?.departureDate} />
                {trip.inbound && (
                  <FlightInfo flight={trip.inbound} date={trip.search?.returnDate} />
                )}
              </div>
            </article>
          )}
          {trip.hotel && trip.rooms.length > 0 && (
            <article className={cardClass}>
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-lg font-semibold">Отель</h2>
                <Link to="/hotels" className={editClass}>
                  Изменить
                </Link>
              </div>
              <div className="mt-2 text-sm leading-6">
                <p className="font-semibold">{trip.hotel.name}</p>
                <p className="text-text-secondary">
                  {formatTransferDate(hotelPeriod.start)} – {formatTransferDate(hotelPeriod.end)} ·{' '}
                  {trip.nights ? `${trip.nights} ноч.` : 'Укажите даты проживания'}
                </p>
                <p className="text-text-secondary">
                  {trip.hotel.breakfast ? 'Завтрак доступен' : 'Без завтрака'} ·{' '}
                  {trip.hotel.cancellationPolicy ??
                    (trip.hotel.freeCancellation
                      ? 'Бесплатная отмена'
                      : 'Условия отмены уточняйте')}
                </p>
                {trip.rooms.map(({ room, quantity }) => (
                  <p key={room.id}>
                    {room.name} · {quantity} шт.
                  </p>
                ))}
              </div>
            </article>
          )}
          {trip.insurance && (
            <article className={cardClass}>
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-lg font-semibold">Страховка</h2>
                <Link to="/insurance" className={editClass}>
                  Изменить
                </Link>
              </div>
              <p className="mt-2 text-sm font-semibold">{trip.insurance.name}</p>
              <p className="mt-1 text-sm text-text-secondary">
                {trip.passengers} пассажиров · {formatTransferDate(insurancePeriod.start)} –{' '}
                {formatTransferDate(insurancePeriod.end)}
              </p>
            </article>
          )}
          {option && transfer && trip.hotel && (
            <article className={cardClass}>
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-lg font-semibold">Трансфер</h2>
                <Link to="/transfer" className={editClass}>
                  Изменить
                </Link>
              </div>
              <div className="mt-2 text-sm leading-6">
                <p className="font-semibold">
                  {trip.outbound?.arrival.city
                    ? `Аэропорт ${trip.outbound.arrival.city}`
                    : 'Аэропорт'}{' '}
                  → {trip.hotel.name}
                </p>
                <p className="text-text-secondary">
                  {formatTransferDate(outboundDate)} · {outboundTime || 'время не выбрано'}
                </p>
                {transfer.roundTrip && (
                  <>
                    <p className="mt-2 font-semibold">
                      {trip.hotel.name} →{' '}
                      {trip.inbound?.departure.city || trip.outbound?.arrival.city
                        ? `Аэропорт ${trip.inbound?.departure.city || trip.outbound?.arrival.city}`
                        : 'аэропорт'}
                    </p>
                    <p className="text-text-secondary">
                      {formatTransferDate(returnDate)} · {returnTime || 'время не выбрано'}
                    </p>
                  </>
                )}
                <p className="text-text-secondary">
                  {[option.name, trip.hotel.address].filter(Boolean).join(' · ')}
                </p>
              </div>
            </article>
          )}
          <article className={cardClass}>
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-lg font-semibold">Пассажиры и контакты</h2>
              <Link to="/passengers" className={editClass}>
                Изменить
              </Link>
            </div>
            {storedPassengers && storedPassengers.passengers.length > 0 ? (
              <div className="mt-2 space-y-1.5 text-sm leading-6">
                {storedPassengers.passengers.map((passenger, index) => (
                  <p key={`${passenger.category}-${index}`}>
                    <span className="font-semibold">
                      {[passenger.surname, passenger.name].filter(Boolean).join(' ') ||
                        `Пассажир ${index + 1}`}
                    </span>{' '}
                    <span className="text-text-secondary">
                      · {passenger.category}
                      {passenger.birthDate ? ` · ${passenger.birthDate}` : ''}
                      {passenger.documentNumber
                        ? ` · ${passenger.document}: ${passenger.documentNumber}`
                        : ''}
                    </span>
                  </p>
                ))}
                {(storedPassengers.buyer.phone || storedPassengers.buyer.email) && (
                  <p className="pt-1 text-text-secondary">
                    Контакты:{' '}
                    {[storedPassengers.buyer.phone, storedPassengers.buyer.email]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-2 text-sm text-text-secondary">
                Данные пассажиров и контакты пока не заполнены.
              </p>
            )}
          </article>
          <div className="flex items-start gap-3 px-1 py-2 text-sm leading-6 text-text-primary">
            <span aria-hidden="true" className="mt-2 size-2 shrink-0 rounded-full bg-[#d1a900]" />
            <p>
              <strong className="font-semibold">Единое бронирование. </strong>
              Услуги подтверждаются по очереди. При изменении цены потребуется подтверждение.
            </p>
          </div>
        </div>
        <aside className="rounded-2xl border border-[#e1e4e8] bg-white p-4 shadow-sm md:p-5">
          <h2 className="text-xl font-semibold">Ваша поездка</h2>
          {trip.outbound && <FlightPriceRow />}
          {trip.rooms.length > 0 && <HotelRoomsPriceRow rooms={trip.rooms} nights={trip.nights} />}
          {trip.insurance && <InsurancePriceRow total={insuranceTotal} />}
          {option && transfer && (
            <TransferPriceRow
              price={option.price}
              trips={transfer.roundTrip ? 2 : 1}
              total={option.routeType ? transferTotal : undefined}
            />
          )}
          <div className="mt-4 flex justify-between gap-3 text-sm">
            <span>Сервисный сбор</span>
            <strong>{hasIncompleteHotel ? 'Укажите даты' : formatPrice(serviceFee)}</strong>
          </div>
          <div className="mt-4 flex justify-between border-t border-[#e1e4e8] pt-4 font-semibold">
            <span>Итого</span>
            <span>{totalLabel}</span>
          </div>
          <button
            type="button"
            onClick={() => void startBooking()}
            disabled={!trip.outbound || hasIncompleteHotel || isSubmitting}
            className="mt-4 hidden min-h-11 w-full cursor-pointer rounded-xl bg-accent px-6 text-sm font-semibold hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60 md:block"
          >
            {isSubmitting ? 'Создаём заказ…' : 'Продолжить'}
          </button>
        </aside>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-4 border-t border-[#e1e4e8] bg-white p-4 shadow-lg md:hidden">
        <div>
          <p className="text-xs text-text-secondary">Итого</p>
          <p className="font-semibold">{totalLabel}</p>
        </div>
        <button
          type="button"
          onClick={() => void startBooking()}
          disabled={!trip.outbound || hasIncompleteHotel || isSubmitting}
          className="min-h-11 cursor-pointer rounded-xl bg-accent px-5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? 'Создаём…' : 'Продолжить'}
        </button>
      </div>
    </section>
  )
}
export default TripReviewPage
