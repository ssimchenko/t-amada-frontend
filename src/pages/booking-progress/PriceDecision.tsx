export function PriceDecision({
  isConfirming,
  isRejecting,
  onConfirm,
  onReject,
}: {
  isConfirming: boolean
  isRejecting: boolean
  onConfirm: () => void
  onReject: () => void
}) {
  const disabled = isConfirming || isRejecting
  const style =
    'min-h-10 cursor-pointer rounded-xl px-3 text-sm font-semibold hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60'
  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        disabled={disabled}
        onClick={onConfirm}
        className={style + ' bg-accent text-text-primary'}
      >
        {isConfirming ? 'Подтверждаем…' : 'Принять цену'}
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={onReject}
        className={style + ' bg-[#e7e9ec] text-[#544920]'}
      >
        {isRejecting ? 'Отменяем…' : 'Отменить заказ'}
      </button>
    </div>
  )
}
