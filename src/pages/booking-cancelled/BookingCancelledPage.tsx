import { Link } from '@tanstack/react-router'
import { useEffect } from 'react'
import { useOrderHistoryQuery, useOrderQuery } from '@/entities/order'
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

function BookingCancelledPage() {
  const orderId = resolveActiveOrderId() ?? ''
  const stored = readStoredBookingById(orderId)

  const orderQuery = useOrderQuery(orderId, Boolean(orderId))
  const historyQuery = useOrderHistoryQuery(orderId, Boolean(orderId))
  const order = orderQuery.isError ? undefined : orderQuery.data

  useEffect(() => {
    if (order) updateStoredOrderSnapshot(order)
  }, [order])

  if (!orderId) return <OrderMissingState title="Отменённый заказ не найден" />
  if (orderQuery.isLoading && !order) return <OrderLoadingState orderId={orderId} />
  if (orderQuery.isError) {
    return <OrderErrorState error={orderQuery.error} onRetry={() => void orderQuery.refetch()} />
  }
  if (!order) return null

  if (order.status !== 'CANCELLED' && order.status !== 'COMPLETED') {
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

  if (order.status !== 'CANCELLED') {
    return (
      <section className="py-10">
        <h1 className="text-2xl font-semibold">Отменённый заказ не найден</h1>
        <Link
          to="/booking/success"
          search={{ orderId: order.id }}
          className="mt-4 inline-flex rounded-xl bg-accent px-5 py-3 font-semibold"
        >
          Открыть заказ
        </Link>
      </section>
    )
  }

  const steps = order.bookingSteps ?? []
  const confirmed = steps.filter((s) => s.status === 'CONFIRMED').length
  const hasFailure = steps.some((s) => s.status === 'FAILED')
  const history = historyQuery.data?.length ? historyQuery.data : order.operationHistory

  return (
    <section className="relative isolate min-h-[calc(100vh-80px)] pt-6 pb-[200px] sm:pt-10 md:pb-[240px]">
      <BookingBackground />
      <header className="flex items-start gap-4 border-b border-[#e1e4e8] pb-6 sm:items-center">
        <div
          aria-hidden="true"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#fff0ef] text-2xl font-semibold text-[#c32d21]"
        >
          !
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold sm:text-3xl">Заказ отменён</h1>
          <p className="mt-1 text-sm text-text-secondary">
            Заказ № {formatOrderCode(order.id)}
            {!hasFailure &&
              order.userMessage &&
              order.userMessage !== 'Заказ отменён' &&
              ' · ' + order.userMessage}
          </p>
        </div>
        {steps.length > 0 && (
          <p className="hidden text-sm font-semibold sm:block">
            Подтверждено услуг: {confirmed} из {steps.length}
          </p>
        )}
      </header>
      <BookingResultSteps order={order} trip={stored?.trip} />
      <OrderHistoryList
        history={history}
        onRetry={historyQuery.isError ? () => void historyQuery.refetch() : undefined}
      />
      <div className="mt-5 grid grid-cols-2 gap-2 sm:flex sm:justify-end">
        <Link
          to="/trips"
          className="flex min-h-11 items-center justify-center rounded-xl bg-[#e7e9ec] px-3 text-center text-sm font-semibold sm:px-6"
        >
          Мои поездки
        </Link>
        <Link
          to="/"
          className="flex min-h-11 items-center justify-center rounded-xl bg-accent px-3 text-center text-sm font-semibold sm:px-6"
        >
          Собрать заново
        </Link>
      </div>
    </section>
  )
}
export default BookingCancelledPage
