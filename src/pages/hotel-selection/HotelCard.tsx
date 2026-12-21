import { optimizedImageUrl } from './imageUrl'
import type { Hotel } from './hotels'
import CardPrice from '@/shared/CardPrice'

function HotelCard({
  hotel,
  selected = false,
  onSelect,
  nights,
}: {
  hotel: Hotel
  selected?: boolean
  onSelect: (hotel: Hotel) => void
  nights?: number | null
}) {
  const cancellationLabel =
    hotel.cancellationPolicy ?? (hotel.freeCancellation ? 'Бесплатная отмена' : undefined)

  return (
    <div className="@container">
      <article
        aria-label={`Отель ${hotel.name}`}
        onClick={() => onSelect(hotel)}
        className={`flex min-w-0 cursor-pointer flex-col gap-4 rounded-xl border bg-white p-4 hover:shadow-sm @min-[650px]:flex-row ${selected ? 'border-2 border-text-primary' : 'border-[#e1e4e8]'}`}
      >
        {hotel.image && (
          <img
            src={optimizedImageUrl(hotel.image, 640)}
            alt={`Фотография отеля ${hotel.name}`}
            loading="lazy"
            className="h-36 w-full shrink-0 rounded-lg bg-[#f2f3f4] object-cover @min-[650px]:h-28 @min-[650px]:w-40"
          />
        )}
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-base font-semibold">{hotel.name}</h3>
          <p className="mt-1 text-sm text-text-secondary">
            {hotel.stars} {hotel.stars >= 2 && hotel.stars <= 4 ? 'звезды' : 'звёзд'} ·{' '}
            {hotel.description}
          </p>
          <p className="mt-2 text-xs text-text-secondary">{hotel.amenities.join(' · ')}</p>
          {cancellationLabel && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <span
                className={`rounded-md px-2.5 py-1 text-xs leading-4 ${
                  hotel.freeCancellation
                    ? 'bg-[#fff7db] text-[#695300]'
                    : 'bg-[#f2f3f4] text-text-secondary'
                }`}
              >
                {cancellationLabel}
              </span>
            </div>
          )}
        </div>
        <div className="flex items-end justify-between gap-3 @min-[650px]:flex-col">
          <CardPrice
            price={hotel.price}
            unit="за ночь"
            align="container"
            from
            total={nights && nights > 1 ? (hotel.totalPrice ?? null) : null}
            totalLabel="за проживание"
          />
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              onSelect(hotel)
            }}
            aria-pressed={selected}
            className={`h-9 rounded-xl px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 ${selected ? 'bg-accent' : 'bg-[#e7e9ec] hover:bg-[#dfe2e6]'}`}
          >
            {selected ? 'Выбрано' : 'Выбрать'}
          </button>
        </div>
      </article>
    </div>
  )
}

export default HotelCard
