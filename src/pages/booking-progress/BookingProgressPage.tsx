import { apiErrorMessage } from '@/shared/api'
import { useNavigate } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import {
  useCancelOrderMutation,
  useConfirmPriceMutation,
  useOrderEvents,
  useOrderHistoryQuery,
  useOrderQuery,
  useRejectPriceMutation,
  useStartOrderMutation,
  type BookingStatus,
} from '@/entities/order'
import formatPrice from '@/pages/flight-selection/formatPrice'
import BookingBackground from '@/shared/BookingBackground'
import {
  formatOrderCode,
  readStoredBookingById,
  resolveActiveOrderId,
  updateStoredOrderSnapshot,
} from './bookingData'
import { BookingStepCard } from './BookingStepCard'
import { OrderHistoryList } from './OrderHistoryList'
import { OrderErrorState, OrderLoadingState, OrderMissingState } from './OrderLoadState'
import { PriceDecision } from './PriceDecision'

const STEP_BADGES: Record<BookingStatus, { text: string; style: string }> = {
  PENDING: { text: 'Ожидает', style: 'bg-[#f0f1f3] text-text-primary' },
  PROCESSING: { text: 'Подтверждаем', style: 'bg-[#fff3cc] text-[#966000]' },
  AWAITING_PRICE_CONFIRMATION: {
    text: 'Изменилась цена',
    style: 'bg-[#fff3cc] text-[#966000]',
  },
  CONFIRMED: { text: 'Подтверждён', style: 'bg-[#e7f6ec] text-[#13864c]' },
  FAILED: { text: 'Не подтверждён', style: 'bg-[#fff0ef] text-[#bd291f]' },
  CANCELLING: { text: 'Отменяем', style: 'bg-[#fff3cc] text-[#966000]' },
  CANCELLED: { text: 'Отменён', style: 'bg-[#fff0ef] text-[#bd291f]' },
}

function BookingProgressPage() {
  const navigate = useNavigate()
  const orderId = resolveActiveOrderId() ?? ''
  const stored = readStoredBookingById(orderId)

  const orderQuery = useOrderQuery(orderId, Boolean(orderId), (query) => {
    if (query.state.error) return false
    const status = query.state.data?.status
    if (status === 'COMPLETED' || status === 'CANCELLED') return false
    return status === 'AWAITING_USER_CONFIRMATION' ? 10000 : 2000
  })

  const order = orderQuery.isError ? undefined : orderQuery.data
  const historyQuery = useOrderHistoryQuery(orderId, Boolean(orderId))
  const startOrder = useStartOrderMutation(orderId)
  const confirmPrice = useConfirmPriceMutation(orderId)
  const rejectPrice = useRejectPriceMutation(orderId)
  const cancelOrder = useCancelOrderMutation(orderId)

  const shouldStream =
    Boolean(order) && order?.status !== 'COMPLETED' && order?.status !== 'CANCELLED'
  useOrderEvents(orderId, shouldStream)

  const autoStartedRef = useRef<string | null>(null)
  const autoCancelledRef = useRef<string | null>(null)
  const { mutate: triggerStart, isPending: isStartPending } = startOrder
  const { mutate: triggerCancel, isPending: isCancelPending } = cancelOrder

  useEffect(() => {
    if (order) updateStoredOrderSnapshot(order)
  }, [order])

  useEffect(() => {
    if (!orderId || !order) return
    if (order.status === 'NEW' && autoStartedRef.current !== orderId && !isStartPending) {
      autoStartedRef.current = orderId
      triggerStart()
    }
  }, [orderId, order, isStartPending, triggerStart])

  useEffect(() => {
    if (!orderId || !order) return
    if (order.status === 'FAILED' && autoCancelledRef.current !== orderId && !isCancelPending) {
      autoCancelledRef.current = orderId
      triggerCancel()
    }
  }, [orderId, order, isCancelPending, triggerCancel])

  useEffect(() => {
    if (!order) return
    if (order.status === 'COMPLETED') {
      void navigate({ to: '/booking/success', search: { orderId: order.id }, replace: true })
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
  if (orderQuery.isLoading && !order) return <OrderLoadingState orderId={orderId} withBackground />
  if (orderQuery.isError) {
    return <OrderErrorState error={orderQuery.error} onRetry={() => void orderQuery.refetch()} />
  }
  if (!order) return null

  const steps = order.bookingSteps ?? []
  const flightCount = steps.filter((s) => s.type === 'FLIGHT').length
  const confirmedCount = steps.filter((s) => s.status === 'CONFIRMED').length
  const activeIndex = steps.findIndex(
    (s) => s.status === 'PROCESSING' || s.status === 'AWAITING_PRICE_CONFIRMATION',
  )
  const currentStep =
    activeIndex >= 0 ? activeIndex + 1 : Math.min(confirmedCount + 1, Math.max(steps.length, 1))

  const isAwaitingPrice = order.status === 'AWAITING_USER_CONFIRMATION'
  const pendingPrices = steps.filter((step) => step.status === 'AWAITING_PRICE_CONFIRMATION')
  const canDecide =
    isAwaitingPrice &&
    pendingPrices.length > 0 &&
    pendingPrices.every(
      (step) =>
        (step.type === 'FLIGHT' || step.type === 'HOTEL') &&
        step.proposedPrice != null &&
        Number.isFinite(step.proposedPrice),
    )
  const decision = canDecide ? (
    <PriceDecision
      isConfirming={confirmPrice.isPending}
      isRejecting={rejectPrice.isPending}
      onConfirm={() => {
        rejectPrice.reset()
        confirmPrice.mutate()
      }}
      onReject={() => {
        confirmPrice.reset()
        rejectPrice.mutate()
      }}
    />
  ) : null
  const isCancellingOrFailed = order.status === 'CANCELLING' || order.status === 'FAILED'
  const isFinished = order.status === 'COMPLETED' || order.status === 'CANCELLED'

  const headerTitle = isAwaitingPrice
    ? 'Подтвердите изменение цены'
    : isCancellingOrFailed
      ? 'Отменяем бронирование'
      : 'Бронируем поездку'

  const progressText = isAwaitingPrice
    ? 'Требуется подтверждение'
    : isCancellingOrFailed
      ? 'Обновляем статусы услуг'
      : isFinished
        ? 'Обработка завершена'
        : `Шаг ${currentStep} из ${Math.max(steps.length, 1)}`

  const history = historyQuery.data?.length ? historyQuery.data : order.operationHistory
  const actionError = isAwaitingPrice
    ? (confirmPrice.error ?? rejectPrice.error)
    : cancelOrder.error

  return (
    <section className="relative isolate min-h-[calc(100vh-80px)] pt-6 pb-[200px] md:pt-10 md:pb-[240px]">
      <BookingBackground />
      <header className="mt-5 flex items-start gap-4 border-b border-[#e1e4e8] pb-5 md:items-center">
        <div
          aria-hidden="true"
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-xl ${
            isCancellingOrFailed ? 'bg-[#fff0ef] text-[#c32d21]' : 'bg-[#fff3c4] text-[#a36c00]'
          }`}
        >
          {isAwaitingPrice || isCancellingOrFailed ? (
            <span className="font-semibold">!</span>
          ) : (
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#d7b653]/40 border-t-[#a36c00] motion-reduce:animate-none" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold md:text-3xl">{headerTitle}</h1>
          <p className="mt-1 text-sm text-text-secondary">
            Заказ № {formatOrderCode(order.id)} ·{' '}
            {canDecide && order.proposedTotalPrice != null ? (
              <>
                <del className="whitespace-nowrap">{formatPrice(order.totalPrice)}</del>{' '}
                <strong className="whitespace-nowrap text-text-primary">
                  {formatPrice(order.proposedTotalPrice)}
                </strong>{' '}
                со сбором
              </>
            ) : (
              formatPrice(order.totalPrice)
            )}
          </p>
          <p className="mt-2 text-sm font-semibold md:hidden">{progressText}</p>
        </div>
        <p className="hidden shrink-0 text-sm font-semibold md:block">{progressText}</p>
      </header>

      {isAwaitingPrice && !canDecide && (
        <div role="status" className="mt-4 text-sm">
          Ожидаем данные о новой цене.{' '}
          <button type="button" className="underline" onClick={() => void orderQuery.refetch()}>
            Обновить статус
          </button>
        </div>
      )}

      {isCancellingOrFailed && (
        <div
          role="status"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#f5f6f7] p-4 text-sm"
        >
          <p>Проверяем, какие услуги удалось отменить. Статусы обновятся автоматически.</p>
          <div className="flex flex-wrap gap-2">
            {cancelOrder.isError && (
              <button
                type="button"
                onClick={() => cancelOrder.mutate()}
                className="min-h-10 cursor-pointer rounded-xl bg-accent px-4 text-sm font-semibold"
              >
                Повторить отмену
              </button>
            )}
            <button
              type="button"
              onClick={() => void orderQuery.refetch()}
              className="min-h-10 cursor-pointer rounded-xl border border-[#cfd3d8] bg-white px-4 text-sm font-semibold hover:bg-[#f5f6f7]"
            >
              Обновить статус
            </button>
          </div>
        </div>
      )}

      {order.status === 'NEW' && startOrder.isError && (
        <div
          role="alert"
          className="mt-4 rounded-2xl border border-[#f5c2bf] bg-[#fff5f4] p-4 text-sm text-[#8a1f17]"
        >
          <p className="font-semibold">Не удалось запустить бронирование</p>
          <p className="mt-1">{apiErrorMessage(startOrder.error)}</p>
          <button
            type="button"
            onClick={() => startOrder.mutate()}
            className="mt-3 min-h-10 cursor-pointer rounded-xl bg-accent px-4 text-xs font-semibold text-text-primary"
          >
            Запустить бронирование
          </button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="mt-4 rounded-2xl border border-[#f5c2bf] bg-[#fff5f4] p-3.5 text-sm text-[#8a1f17]"
        >
          {apiErrorMessage(actionError)}
        </div>
      )}

      <div className="mt-4 overflow-hidden rounded-2xl border border-[#e1e4e8] md:grid md:grid-cols-2 md:gap-3 md:overflow-visible md:rounded-none md:border-0">
        {steps.map((step) => {
          const state = STEP_BADGES[step.status] ?? STEP_BADGES.PENDING
          return (
            <BookingStepCard
              key={step.id}
              step={step}
              trip={stored?.trip}
              hasMultipleFlights={flightCount > 1}
              failureMessage={order.userMessage}
              badgeText={state.text}
              badgeClassName={state.style}
              showPriceTransition={canDecide && step.status === 'AWAITING_PRICE_CONFIRMATION'}
            >
              {pendingPrices.length === 1 && pendingPrices[0].id === step.id && decision}
            </BookingStepCard>
          )
        })}
      </div>

      {canDecide && pendingPrices.length > 1 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm">Решение применяется ко всем изменённым ценам.</p>
          {decision}
        </div>
      )}

      {!isAwaitingPrice && !isCancellingOrFailed && (
        <div className="mt-4 rounded-2xl bg-[#f3f4f5] p-4 text-sm leading-6 text-text-secondary md:hidden">
          <strong>Можно закрыть страницу</strong>
          <p>
            Поездка сохранится в разделе «Мои поездки». Мы продолжим бронирование и покажем
            результат.
          </p>
        </div>
      )}

      <OrderHistoryList
        history={history}
        onRetry={historyQuery.isError ? () => void historyQuery.refetch() : undefined}
      />
    </section>
  )
}
export default BookingProgressPage
