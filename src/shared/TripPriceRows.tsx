import formatPrice from '@/pages/flight-selection/formatPrice'
import { getTripFlightDetails, getTripFlightPrice } from '@/pages/hotel-selection/tripFlightPrice'
import { formatFlightPassengers } from './flightPriceDescription'
import { getRoomStayTotal, type SelectedRoom } from '@/pages/hotel-selection/roomSelection'

function Row({
  label,
  price,
  details,
}: {
  label: string
  price: string
  details?: string | string[]
}) {
  return (
    <div className="mt-4 text-sm">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-semibold text-text-primary">{label}</span>
        <strong className="shrink-0 whitespace-nowrap">{price}</strong>
      </div>
      {details && (
        <div className="mt-1.5 space-y-1 text-xs leading-4 text-text-secondary">
          {(Array.isArray(details) ? details : [details]).map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      )}
    </div>
  )
}

export function FlightPriceRow() {
  const { outbound, inbound, passengers, passengerCounts } = getTripFlightDetails()
  const parts = [
    outbound &&
      (outbound.totalPrice != null
        ? `Туда: ${formatPrice(outbound.totalPrice)}`
        : `Туда: ${formatPrice(outbound.price)} × ${passengers}`),
    inbound &&
      (inbound.totalPrice != null
        ? `Обратно: ${formatPrice(inbound.totalPrice)}`
        : `Обратно: ${formatPrice(inbound.price)} × ${passengers}`),
  ].filter((part): part is string => Boolean(part))
  if (parts.length && passengerCounts) parts.push(formatFlightPassengers(passengerCounts))
  return (
    <Row
      label="Авиабилет"
      price={formatPrice(getTripFlightPrice())}
      details={parts.length ? parts : undefined}
    />
  )
}
export function HotelPriceRow({
  nightlyPrice,
  nights,
}: {
  nightlyPrice: number
  nights: number | null
}) {
  return (
    <Row
      label="Отель"
      price={nights ? formatPrice(nightlyPrice * nights) : 'Укажите даты'}
      details={
        nights
          ? `${formatPrice(nightlyPrice)} за ночь × ${nights} ${new Intl.PluralRules('ru').select(nights) === 'one' ? 'ночь' : new Intl.PluralRules('ru').select(nights) === 'few' ? 'ночи' : 'ночей'}`
          : `${formatPrice(nightlyPrice)} за ночь`
      }
    />
  )
}
export function InsurancePriceRow({ total }: { total: number | null }) {
  return <Row label="Страховка" price={total === null ? 'Укажите даты' : formatPrice(total)} />
}

export function HotelRoomsPriceRow({
  rooms,
  nights,
}: {
  rooms: SelectedRoom[]
  nights: number | null
}) {
  const total = getRoomStayTotal(rooms, nights)
  return (
    <Row
      label="Отель"
      price={nights ? formatPrice(total) : 'Укажите даты'}
      details={rooms.map(({ room, quantity }) =>
        room.totalPrice != null && nights
          ? `${room.name}: ${formatPrice(room.totalPrice)} × ${quantity} = ${formatPrice(room.totalPrice * quantity)}`
          : `${room.name}: ${formatPrice(room.price)} × ${quantity} × ${nights ?? 'укажите даты'}${nights ? ' ноч.' : ''} = ${nights ? formatPrice(room.price * quantity * nights) : 'укажите даты'}`,
      )}
    />
  )
}

export function TransferPriceRow({
  price,
  trips,
  total,
}: {
  price: number
  trips: number
  total?: number
}) {
  const resolvedTotal = total ?? price * trips
  const details =
    total != null
      ? trips === 1
        ? `В отель: ${formatPrice(resolvedTotal)}`
        : `В отель и обратно: ${formatPrice(resolvedTotal)}`
      : trips === 1
        ? `В отель: ${formatPrice(price)}`
        : [`В отель: ${formatPrice(price)}`, `В аэропорт: ${formatPrice(price)}`]
  return <Row label="Трансфер" price={formatPrice(resolvedTotal)} details={details} />
}
