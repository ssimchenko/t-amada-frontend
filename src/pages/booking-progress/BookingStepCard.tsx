import type { ReactNode } from 'react'
import type { BookingStepDto } from '@/entities/order'
import formatPrice from '@/pages/flight-selection/formatPrice'
import { getStepDisplayName, type BookingTrip } from './bookingData'
import BookingTripDetails from './BookingTripDetails'

export function BookingStepCard({
  step,
  trip,
  hasMultipleFlights,
  badgeText,
  badgeClassName,
  failureMessage,
  showPriceTransition = false,
  children,
}: {
  step: BookingStepDto
  trip?: BookingTrip
  hasMultipleFlights: boolean
  badgeText: string
  badgeClassName: string
  failureMessage?: string | null
  showPriceTransition?: boolean
  children?: ReactNode
}) {
  const name = getStepDisplayName(step.type, step.flightDirection, hasMultipleFlights)
  const proposedPrice = showPriceTransition ? step.proposedPrice : null
  const failed = step.status === 'FAILED'
  const reason =
    step.userMessage?.trim() ||
    (failureMessage &&
      !/^Заказ отменён[.!]?$/i.test(failureMessage.trim()) &&
      failureMessage.trim()) ||
    {
      FLIGHT: 'Авиакомпания не подтвердила бронирование билета.',
      HOTEL: 'Отель не подтвердил бронирование номера.',
      INSURANCE: 'Не удалось оформить страховку.',
      TRANSFER: 'Не удалось оформить трансфер.',
    }[step.type]

  return (
    <article
      aria-label={name}
      className={
        'flex min-h-16 min-w-0 flex-col justify-between gap-1 border-b px-4 py-4 max-md:last:border-b-0 md:rounded-2xl md:border md:p-5 md:odd:last:col-span-2 ' +
        (failed ? 'bg-[#fffdf5] border-[#edda90]' : 'bg-white border-[#e1e4e8]')
      }
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1 basis-32">
          <h2 className="font-semibold">{name}</h2>
          <BookingTripDetails
            trip={trip}
            service={{ id: step.type.toLowerCase(), name, price: step.price }}
            step={step}
          />
        </div>
        <span className={`shrink-0 rounded-lg px-3 py-2 text-xs font-semibold ${badgeClassName}`}>
          {badgeText}
        </span>
      </div>
      {failed ? (
        <div className="mt-2 flex flex-col gap-3 border-t border-[#eee4be] pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div role="status" className="flex min-w-0 items-start gap-2.5 sm:flex-1 sm:basis-56">
            <span
              aria-hidden="true"
              className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#ffefb0] text-sm font-bold text-[#775500]"
            >
              !
            </span>
            <div className="min-w-0 text-sm leading-5">
              <p className="font-semibold">Причина отказа</p>
              <p className="mt-1 break-words text-[#4c4e52]">{reason}</p>
            </div>
          </div>
          {children}
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {proposedPrice != null ? (
            <p aria-live="polite" className="flex flex-wrap items-baseline gap-2">
              <del className="whitespace-nowrap text-sm text-text-secondary">
                <span className="sr-only">Старая цена </span>
                {formatPrice(step.previousPrice ?? step.price)}
              </del>
              <strong className="whitespace-nowrap text-lg text-text-primary">
                <span className="sr-only">Новая цена </span>
                {formatPrice(proposedPrice)}
              </strong>
            </p>
          ) : (
            <p className="hidden text-sm text-text-secondary md:block">{formatPrice(step.price)}</p>
          )}
          {children}
        </div>
      )}
    </article>
  )
}
