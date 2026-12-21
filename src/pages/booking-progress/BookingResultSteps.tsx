import { Link } from '@tanstack/react-router'
import type { BookingStepDto, OrderDto } from '@/entities/order'
import { getReselection } from '@/pages/booking-cancelled/reselection'
import type { BookingTrip } from './bookingData'
import { BookingStepCard } from './BookingStepCard'

function resultBadge(step: BookingStepDto, completed: boolean) {
  const feminine = step.type === 'INSURANCE'
  switch (step.status) {
    case 'CONFIRMED':
      return {
        text: completed ? 'Готово' : feminine ? 'Подтверждена' : 'Подтверждён',
        style: 'bg-[#e7f6ec] text-[#13864c]',
      }
    case 'FAILED':
      return {
        text: feminine ? 'Не подтверждена' : 'Не подтверждён',
        style: 'bg-[#fff0ef] text-[#a9271d]',
      }
    case 'CANCELLED':
      return { text: feminine ? 'Отменена' : 'Отменён', style: 'bg-[#f0f1f3] text-text-secondary' }
    case 'CANCELLING':
      return { text: 'Отменяем', style: 'bg-[#fff3cc] text-[#805600]' }
    case 'PROCESSING':
      return { text: 'Подтверждаем', style: 'bg-[#fff3cc] text-[#805600]' }
    case 'AWAITING_PRICE_CONFIRMATION':
      return { text: 'Изменилась цена', style: 'bg-[#fff3cc] text-[#805600]' }
    case 'PENDING':
      return {
        text: feminine ? 'Не оформлена' : 'Не оформлен',
        style: 'bg-[#f0f1f3] text-text-secondary',
      }
    default:
      return { text: 'Статус уточняется', style: 'bg-[#f0f1f3] text-text-secondary' }
  }
}

export function BookingResultSteps({ order, trip }: { order: OrderDto; trip?: BookingTrip }) {
  const steps = order.bookingSteps ?? []
  const flightCount = steps.filter((s) => s.type === 'FLIGHT').length
  const failed = steps.filter((s) => s.status === 'FAILED')
  const completed = order.status === 'COMPLETED'
  const retry = !completed || failed.length > 0 ? getReselection(steps) : null
  return (
    <div className="mt-4 overflow-hidden rounded-2xl border border-[#e1e4e8] md:grid md:grid-cols-2 md:gap-3 md:overflow-visible md:rounded-none md:border-0">
      {steps.map((step) => {
        const badge = resultBadge(step, completed)
        return (
          <BookingStepCard
            key={step.id}
            step={step}
            trip={trip}
            hasMultipleFlights={flightCount > 1}
            badgeText={badge.text}
            badgeClassName={badge.style}
            failureMessage={failed.length === 1 ? order.userMessage : undefined}
          >
            {retry?.id === step.id && (
              <Link
                to={retry.to}
                state={{ replaceReturn: retry.replaceReturn }}
                onClick={retry.prepare}
                className="inline-flex min-h-11 w-full shrink-0 items-center justify-center rounded-xl bg-accent px-5 text-sm font-semibold text-text-primary hover:brightness-95 sm:w-auto"
              >
                {retry.label}
              </Link>
            )}
          </BookingStepCard>
        )
      })}
    </div>
  )
}
