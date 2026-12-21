import { apiErrorMessage } from '@/shared/api'
import { Link, useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'
import { useCancelOrderMutation, useOrderHistoryQuery, useOrderQuery } from '@/entities/order'
import formatPrice from '@/pages/flight-selection/formatPrice'
import {
  formatOrderCode,
  readStoredBookingById,
  resolveActiveOrderId,
  updateStoredOrderSnapshot,
} from '@/pages/booking-progress/bookingData'
import { BookingResultSteps } from '@/pages/booking-progress/BookingResultSteps'
import { OrderHistoryList } from '@/pages/booking-progress/OrderHistoryList'
import {
  OrderErrorState,
  OrderLoadingState,
  OrderMissingState,
} from '@/pages/booking-progress/OrderLoadState'
import BookingBackground from '@/shared/BookingBackground'

function BookingSuccessPage() {
  const navigate = useNavigate()
  const orderId = resolveActiveOrderId() ?? ''
  const stored = readStoredBookingById(orderId)

  const orderQuery = useOrderQuery(orderId, Boolean(orderId))
  const historyQuery = useOrderHistoryQuery(orderId, Boolean(orderId))
  const cancelOrder = useCancelOrderMutation(orderId)

  const order = orderQuery.isError ? undefined : orderQuery.data

  useEffect(() => {
    if (order) updateStoredOrderSnapshot(order)
  }, [order])

  useEffect(() => {
    if (!order) return
    if (order.status === 'CANCELLING' || order.status === 'FAILED') {
      void navigate({ to: '/booking', search: { orderId: order.id }, replace: true })
    } else if (order.status === 'CANCELLED') {
      void navigate({ to: '/booking/cancelled', search: { orderId: order.id }, replace: true })
    }
  }, [order, navigate])

  if (!orderId) {
    return (
      <OrderMissingState
        title="Заказ не найден"
        description="Вернитесь к проверке поездки, чтобы начать оформление."
      />
    )
  }
  if (orderQuery.isLoading && !order) return <OrderLoadingState orderId={orderId} />
  if (orderQuery.isError) {
    return <OrderErrorState error={orderQuery.error} onRetry={() => void orderQuery.refetch()} />
  }
  if (!order) return null

  if (order.status === 'CANCELLED') {
    return (
      <section className="py-10">
        <h1 className="text-2xl font-semibold">Заказ не подтверждён</h1>
        <Link
          to="/booking/cancelled"
          search={{ orderId: order.id }}
          className="mt-4 inline-flex rounded-xl bg-accent px-5 py-3 font-semibold"
        >
          Посмотреть результат
        </Link>
      </section>
    )
  }

  if (order.status !== 'COMPLETED') {
    return (
      <section className="py-10">
        <h1 className="text-2xl font-semibold">Бронирование ещё не завершено</h1>
        <Link
          to="/booking"
          search={{ orderId: order.id }}
          className="mt-4 inline-flex rounded-xl bg-accent px-5 py-3 font-semibold"
        >
          Посмотреть статус
        </Link>
      </section>
    )
  }

  const steps = order.bookingSteps ?? []
  const confirmed = steps.filter((s) => s.status === 'CONFIRMED').length
  const allReady = confirmed === steps.length
  const history = historyQuery.data?.length ? historyQuery.data : order.operationHistory

  return (
    <section className="relative isolate min-h-[calc(100vh-80px)] pt-6 pb-[200px] sm:pt-10 md:pb-[240px]">
      <BookingBackground />
      <header className="flex items-start gap-4 border-b border-[#e1e4e8] pb-6 sm:items-center">
        <div
          aria-hidden="true"
          className={
            'flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-2xl font-semibold ' +
            (allReady ? 'bg-[#e7f6ec] text-[#13864c]' : 'bg-[#fff3cc] text-[#805600]')
          }
        >
          {allReady ? '✓' : '!'}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold sm:text-3xl">
            {allReady
              ? 'Поездка забронирована'
              : confirmed
                ? 'Поездка забронирована частично'
                : 'Бронирование не подтверждено'}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Заказ № {formatOrderCode(order.id)} · {formatPrice(order.totalPrice)}
          </p>
        </div>
        <p className="hidden shrink-0 text-sm font-semibold sm:block">
          {allReady
            ? 'Все услуги готовы'
            : 'Подтверждено услуг: ' + confirmed + ' из ' + steps.length}
        </p>
      </header>
      <BookingResultSteps order={order} trip={stored?.trip} />
      <OrderHistoryList
        history={history}
        onRetry={historyQuery.isError ? () => void historyQuery.refetch() : undefined}
      />
      {cancelOrder.isError && (
        <div
          role="alert"
          className="mt-4 rounded-2xl border border-[#f5c2bf] bg-[#fff5f4] p-3.5 text-sm text-[#8a1f17]"
        >
          {apiErrorMessage(cancelOrder.error)}
        </div>
      )}
      <div className="mt-5 grid grid-cols-2 gap-2 sm:flex sm:justify-end">
        <button
          type="button"
          disabled={cancelOrder.isPending}
          onClick={() => cancelOrder.mutate()}
          className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-[#cfd3d8] bg-white px-3 text-sm font-semibold text-text-primary hover:bg-[#f5f6f7] disabled:opacity-60 sm:px-5"
        >
          {cancelOrder.isPending ? 'Отменяем…' : 'Отменить заказ'}
        </button>
        <Link
          to="/"
          className="flex min-h-11 items-center justify-center rounded-xl bg-[#e7e9ec] px-2 text-sm font-semibold hover:brightness-95 sm:px-6"
        >
          На главную
        </Link>
        <Link
          to="/trips"
          className="col-span-2 flex min-h-11 items-center justify-center rounded-xl bg-accent px-2 text-sm font-semibold text-text-primary no-underline hover:brightness-95 sm:col-span-1 sm:px-6"
        >
          Открыть поездку
        </Link>
      </div>
    </section>
  )
}
export default BookingSuccessPage
