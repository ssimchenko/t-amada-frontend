import ErrorPage from '@/pages/error/ErrorPage'
import { apiErrorMessage, type ApiError } from '@/shared/api'
import { Link } from '@tanstack/react-router'
import BookingBackground from '@/shared/BookingBackground'
import { formatOrderCode } from './bookingData'

export function OrderMissingState({ title, description }: { title: string; description?: string }) {
  return (
    <section className="py-10">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {description && <p className="mt-2 text-text-secondary">{description}</p>}
      <Link to="/review" className="mt-4 inline-flex rounded-xl bg-accent px-5 py-3 font-semibold">
        К проверке поездки
      </Link>
    </section>
  )
}

export function OrderLoadingState({
  orderId,
  withBackground = false,
}: {
  orderId: string
  withBackground?: boolean
}) {
  return (
    <section
      className={
        withBackground
          ? 'relative isolate min-h-[calc(100vh-80px)] pt-6 pb-[200px] md:pt-10 md:pb-[240px]'
          : 'py-10'
      }
    >
      {withBackground && <BookingBackground />}
      <div className="mt-5 flex items-center gap-4 rounded-2xl border border-[#e1e4e8] bg-white p-6">
        <span
          aria-hidden="true"
          className="h-6 w-6 animate-spin rounded-full border-2 border-[#d7b653]/40 border-t-[#a36c00] motion-reduce:animate-none"
        />
        <div>
          <h1 className="text-xl font-semibold">Загружаем статус заказа</h1>
          <p className="mt-1 text-sm text-text-secondary">Заказ № {formatOrderCode(orderId)}</p>
        </div>
      </div>
    </section>
  )
}

export function OrderErrorState({ error, onRetry }: { error: ApiError; onRetry: () => void }) {
  if (error.status === 404 || error.status === 400) {
    return (
      <ErrorPage
        kind="notFound"
        title="Заказ не найден"
        description="Проверьте ссылку или выберите заказ в разделе «Мои поездки»."
        returnToTrips
      />
    )
  }
  return (
    <ErrorPage
      kind="error"
      title="Не удалось загрузить заказ"
      description={apiErrorMessage(error)}
      onRetry={onRetry}
      returnToTrips
    />
  )
}
