import type { OrderOperationHistoryDto } from '@/entities/order'

function formatHistoryTime(iso: string): string {
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return '—'
  return new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' }).format(parsed)
}

function getDotColor(status?: string): string {
  if (status === 'FAILED' || status === 'CANCELLED') return 'bg-[#bd291f]'
  if (status === 'AWAITING_PRICE_CONFIRMATION' || status === 'AWAITING_USER_CONFIRMATION') {
    return 'bg-[#d1a900]'
  }
  if (status === 'PROCESSING' || status === 'CANCELLING') return 'bg-[#92979f]'
  return 'bg-[#188a52]'
}

function formatHistoryLabel(entry: OrderOperationHistoryDto): string {
  if (entry.userMessage) return entry.userMessage
  if (entry.status === 'FAILED') return 'Не удалось выполнить операцию'
  if (entry.cancellationReason) return entry.cancellationReason
  if (entry.message) return entry.message
  const service = entry.bookingType ?? entry.stepType
  return service ? `${service}: ${entry.operationType}` : entry.operationType
}

export function OrderHistoryList({
  history,
  onRetry,
}: {
  history?: OrderOperationHistoryDto[]
  onRetry?: () => void
}) {
  const entries = history ?? []

  return (
    <div className="mt-4 hidden rounded-2xl border border-[#e1e4e8] bg-white p-5 md:block">
      <h2 className="text-xl font-semibold">История заказа</h2>
      <ul className="mt-3 space-y-2 text-sm">
        {onRetry && (
          <li role="alert">
            Не удалось обновить историю заказа.{' '}
            <button type="button" className="underline" onClick={onRetry}>
              Повторить
            </button>
          </li>
        )}
        {entries.length > 0 ? (
          entries.map((entry) => (
            <li key={entry.id} className="flex items-start gap-3">
              <span className="w-12 shrink-0 text-text-secondary">
                {formatHistoryTime(entry.createdAt)}
              </span>
              <span
                aria-hidden="true"
                className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${getDotColor(entry.status)}`}
              />
              <span className="min-w-0 flex-1">{formatHistoryLabel(entry)}</span>
            </li>
          ))
        ) : onRetry ? null : (
          <li className="text-text-secondary">История операций обновляется…</li>
        )}
      </ul>
    </div>
  )
}
