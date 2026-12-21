import { apiErrorMessage } from '@/shared/api'
import { Link } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { useOrdersListQuery, type OrderDto } from '@/entities/order'
import formatPrice from '@/pages/flight-selection/formatPrice'
import {
  formatOrderCode,
  getRouteForOrderStatus,
  getStepDisplayName,
  mapOrderStatusToDisplay,
  readActiveOrder,
  readStoredBookings,
  saveStoredBooking,
  setActiveOrder,
  type StoredBooking,
  type TripDisplayStatus,
} from '@/pages/booking-progress/bookingData'
import BookingBackground from '@/shared/BookingBackground'
import SiteFooter from '@/shared/SiteFooter'
import { readDraft, restoreDraft } from './tripDraft'

const statusDetails: Record<TripDisplayStatus, { label: string; className: string }> = {
  pending: { label: 'Бронируем', className: 'bg-[#fff4cf] text-[#806000]' },
  awaiting_confirmation: {
    label: 'Требуется подтверждение',
    className: 'bg-[#fff4cf] text-[#806000]',
  },
  success: { label: 'Забронирована', className: 'bg-[#e5f5ea] text-[#168453]' },
  failed: { label: 'Требуются действия', className: 'bg-[#fff0ef] text-[#b42318]' },
  cancelling: { label: 'Отменяется', className: 'bg-[#fff4cf] text-[#806000]' },
  cancelled: { label: 'Отменена', className: 'bg-[#fff0ef] text-[#b42318]' },
}

function formatDate(date: string | null | undefined) {
  if (!date) return null
  const parsed = new Date(`${date}T00:00:00`)
  return Number.isNaN(parsed.getTime())
    ? null
    : parsed.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
}

function mergeOrders(localBookings: StoredBooking[], remoteOrders?: OrderDto[]): StoredBooking[] {
  const byId = new Map<string, StoredBooking>()
  for (const item of localBookings) {
    byId.set(item.orderId, item)
  }
  for (const remote of remoteOrders ?? []) {
    const existing = byId.get(remote.id)
    const startedAt = existing?.startedAt ?? (Date.parse(remote.createdAt) || Date.now())
    byId.set(remote.id, {
      orderId: remote.id,
      startedAt,
      ...(existing?.trip ? { trip: existing.trip } : {}),
      order: remote,
    })
  }
  return [...byId.values()].sort((a, b) => b.startedAt - a.startedAt)
}

function MyTripsPage() {
  const [draft] = useState(readDraft)
  const draftSearch = draft
    ? (JSON.parse(draft.values['trip-search']!) as {
        origin: string
        destination: string
        departureDate?: string | null
        returnDate?: string | null
      })
    : null

  const [localBookings] = useState<StoredBooking[]>(() => {
    const history = readStoredBookings()
    const current = readActiveOrder()
    return current && !history.some((item) => item.orderId === current.orderId)
      ? [current, ...history].sort((a, b) => b.startedAt - a.startedAt)
      : history
  })

  const ordersListQuery = useOrdersListQuery({ page: 0, size: 20 }, true, (query) => {
    if (query.state.error) return false
    const hasInFlight = query.state.data?.content.some(
      (o) => o.status === 'NEW' || o.status === 'PROCESSING' || o.status === 'CANCELLING',
    )
    return hasInFlight ? 3000 : false
  })

  useEffect(() => {
    const current = readActiveOrder()
    if (current && !readStoredBookings().some((item) => item.orderId === current.orderId)) {
      saveStoredBooking(current)
    }
  }, [])

  const bookings = useMemo(
    () => mergeOrders(localBookings, ordersListQuery.data?.content),
    [localBookings, ordersListQuery.data?.content],
  )

  const showLoading = ordersListQuery.isLoading && bookings.length === 0 && !draft
  const showErrorOnly = ordersListQuery.isError && bookings.length === 0 && !draft

  return (
    <section className="relative isolate flex min-h-[calc(100dvh-62px)] flex-col pt-6 md:min-h-[calc(100dvh-70px)] md:pt-10 lg:min-h-[calc(100dvh-76px)]">
      <BookingBackground />
      <header className="rounded-2xl bg-[radial-gradient(circle_at_90%_0%,rgb(255_221_45_/_22%),transparent_42%),linear-gradient(120deg,#fffdf8,#fff9e4)] p-4 md:p-6">
        <h1 className="text-[22px] leading-7 font-semibold md:text-[28px] md:leading-9 lg:text-[34px] lg:leading-10">
          Мои поездки
        </h1>
        <p className="mt-2 text-sm text-text-secondary">
          Ваши поездки и бронирования в одном месте
        </p>
      </header>

      {ordersListQuery.isError && !showErrorOnly && (
        <div
          role="alert"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#f5c2bf] bg-[#fff5f4] p-4 text-sm text-[#8a1f17]"
        >
          <span>
            Не удалось обновить список заказов. {apiErrorMessage(ordersListQuery.error)} Показаны
            сохранённые поездки.
          </span>
          <button
            type="button"
            onClick={() => void ordersListQuery.refetch()}
            className="min-h-9 cursor-pointer rounded-xl bg-white px-3.5 text-xs font-semibold text-[#8a1f17] ring-1 ring-[#e2b4b0] hover:bg-[#fff0ef]"
          >
            Повторить
          </button>
        </div>
      )}

      {showLoading ? (
        <div className="mt-5 flex items-center gap-4 rounded-2xl border border-[#e1e4e8] bg-white p-6">
          <span
            aria-hidden="true"
            className="h-5 w-5 animate-spin rounded-full border-2 border-[#d7b653]/40 border-t-[#a36c00] motion-reduce:animate-none"
          />
          <p className="text-sm text-text-secondary">Загружаем ваши поездки…</p>
        </div>
      ) : showErrorOnly ? (
        <div role="alert" className="mt-5 rounded-2xl border border-[#f5c2bf] bg-[#fff5f4] p-6">
          <h2 className="text-lg font-semibold text-[#8a1f17]">Не удалось загрузить поездки</h2>
          <p className="mt-1 text-sm text-[#8a1f17]">{apiErrorMessage(ordersListQuery.error)}</p>
          <button
            type="button"
            onClick={() => void ordersListQuery.refetch()}
            className="mt-4 inline-flex min-h-10 cursor-pointer items-center rounded-xl bg-accent px-5 text-sm font-semibold text-text-primary hover:brightness-95"
          >
            Повторить
          </button>
        </div>
      ) : bookings.length === 0 && !draft ? (
        <div className="mt-5 rounded-2xl border border-[#e1e4e8] bg-white p-6 md:p-8">
          <h2 className="text-xl font-semibold">Здесь пока нет поездок</h2>
          <p className="mt-2 text-sm text-text-secondary">
            Выберите направление и соберите свою первую поездку.
          </p>
          <a
            href="/"
            className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-accent px-5 text-sm font-semibold text-text-primary no-underline hover:brightness-95"
          >
            Собрать поездку
          </a>
        </div>
      ) : (
        <div className="mt-5 grid gap-3" aria-label="Список поездок">
          {draft && draftSearch && (
            <article className="rounded-2xl border border-[#e1e4e8] bg-white p-4 md:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold md:text-xl">
                    {draftSearch.origin} → {draftSearch.destination}
                  </h2>
                  <p className="mt-1 text-sm text-text-secondary">Поездка ещё не оформлена</p>
                </div>
                <span className="rounded-lg bg-[#fff4cf] px-3 py-1.5 text-xs font-semibold text-[#806000]">
                  Планируется
                </span>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                <p className="text-sm text-text-secondary">
                  {formatDate(draftSearch.departureDate)}
                  {draftSearch.returnDate ? ` - ${formatDate(draftSearch.returnDate)}` : ''}
                </p>
                <a
                  href={draft.path}
                  onClick={() => restoreDraft(draft)}
                  className="inline-flex min-h-10 items-center rounded-xl bg-accent px-4 text-sm font-semibold text-text-primary no-underline hover:brightness-95"
                >
                  Продолжить оформление
                </a>
              </div>
            </article>
          )}
          {bookings.map((booking) => {
            const order = booking.order
            const displayStatus = mapOrderStatusToDisplay(order?.status)
            const status = statusDetails[displayStatus]
            const targetPath = getRouteForOrderStatus(order?.status)

            const steps = order?.bookingSteps ?? []
            const flightCount = steps.filter((s) => s.type === 'FLIGHT').length
            const flightStep = steps.find((s) => s.type === 'FLIGHT')
            const hotelStep = steps.find((s) => s.type === 'HOTEL')

            const departure = formatDate(
              booking.trip?.departureDate ?? flightStep?.departureDate ?? hotelStep?.checkIn,
            )
            const arrival = formatDate(
              booking.trip?.returnDate ?? hotelStep?.checkOut ?? flightStep?.arrivalDate,
            )
            const total = order?.totalPrice ?? 0
            const servicesLabel = steps.length
              ? steps
                  .map((s) => getStepDisplayName(s.type, s.flightDirection, flightCount > 1))
                  .join(' · ')
              : ''

            return (
              <article
                key={booking.orderId}
                className="rounded-2xl border border-[#e1e4e8] bg-white p-4 md:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-lg font-semibold md:text-xl">
                      {booking.trip?.origin && booking.trip?.destination
                        ? `${booking.trip.origin} → ${booking.trip.destination}`
                        : 'Поездка'}
                    </h2>
                    <p className="mt-1 text-sm text-text-secondary">
                      Заказ № {formatOrderCode(booking.orderId)}
                    </p>
                  </div>
                  <span
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${status.className}`}
                  >
                    {status.label}
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
                  <div className="space-y-1 text-sm text-text-secondary">
                    {departure && (
                      <p>
                        {departure}
                        {arrival ? ` - ${arrival}` : ''}
                      </p>
                    )}
                    {booking.trip?.hotelName && <p>{booking.trip.hotelName}</p>}
                    {servicesLabel && <p>{servicesLabel}</p>}
                  </div>
                  <div className="flex items-center gap-4">
                    <strong className="whitespace-nowrap text-lg">{formatPrice(total)}</strong>
                    <Link
                      to={targetPath}
                      search={{ orderId: booking.orderId }}
                      onClick={() => setActiveOrder(booking)}
                      className="inline-flex min-h-10 items-center rounded-xl bg-[#f0e8c8] px-4 text-sm font-semibold text-[#544920] no-underline hover:bg-[#e8dbab]"
                    >
                      Открыть
                    </Link>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
      <div className="min-h-10 flex-1" aria-hidden="true" />
      <SiteFooter onLandscape />
    </section>
  )
}

export default MyTripsPage
