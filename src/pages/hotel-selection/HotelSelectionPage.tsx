import { apiErrorMessage } from '@/shared/api'
import { Link, useNavigate } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { getTripFlightPrice } from './tripFlightPrice'
import formatPrice from '@/pages/flight-selection/formatPrice'
import HotelCard from './HotelCard'
import TripBackground from '@/shared/TripBackground'
import SkipStepButton from '@/shared/SkipStepButton'
import type { Hotel } from './hotels'
import { useHotelSearchQuery } from '@/entities/hotel'
import { makeHotelSearchParams, mapHotel } from './hotelApiAdapter'
import BookingSteps from '@/shared/BookingSteps'
import HotelFiltersPanel from './HotelFiltersPanel'
import FilterTrigger from '@/shared/FilterTrigger'
import { defaultHotelFilters, filterHotels, type HotelFilters } from './hotelFilters'
import HotelDetailsDialog from './HotelDetailsDialog'
import {
  getSelectedHotel,
  getRoomStayTotal,
  readRoomSelection,
  resolveSelectedRooms,
} from './roomSelection'
import TripPeriodPicker from '@/shared/TripPeriod'
import { formatTripPeriod, getNights, readTripPeriod } from '@/shared/tripPeriodData'
import { FlightPriceRow, HotelRoomsPriceRow } from '@/shared/TripPriceRows'
import { clearTransfer } from '@/pages/transfer/transferSelection'

function HotelSelectionPage() {
  const navigate = useNavigate()
  const [transferRemoved, setTransferRemoved] = useState(false)
  const [visibleCount, setVisibleCount] = useState(3)
  const [savedRoom, setSavedRoom] = useState(readRoomSelection)
  const selectedRooms = resolveSelectedRooms(savedRoom)
  const [detailsHotel, setDetailsHotel] = useState<Hotel | null>(null)
  const [filters, setFilters] = useState<HotelFilters>(defaultHotelFilters)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [filtersButton, setFiltersButton] = useState<HTMLButtonElement | null>(null)
  function updateFilters(next: HotelFilters) {
    setFilters(next)
    setVisibleCount(3)
  }
  function resetFilters() {
    updateFilters(defaultHotelFilters)
  }
  const activeCount =
    Number(filters.minPrice !== null) +
    Number(filters.maxPrice !== null) +
    Number(filters.stars) +
    Number(filters.breakfast) +
    Number(filters.freeCancellation) +
    Number(filters.sort !== 'default')
  const loaderRef = useRef<HTMLDivElement>(null)
  const summaryRef = useRef<HTMLElement>(null)
  const [summaryHeight, setSummaryHeight] = useState(0)
  const [compositionOpen, setCompositionOpen] = useState(false)
  useEffect(() => {
    const element = summaryRef.current
    if (!element) return
    const updateHeight = () => setSummaryHeight(element.getBoundingClientRect().height)
    updateHeight()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(updateHeight)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const [trip] = useState(() => {
    try {
      const search = JSON.parse(sessionStorage.getItem('trip-search') || 'null') as {
        destination: string
        departureDate: string | null
        returnDate: string | null
        isOneWay: boolean
        passengers: { adults: number; children: number; infants: number }
      } | null
      const selected = JSON.parse(sessionStorage.getItem('selected-flights') || 'null') as {
        outbound: string | null
        return: string | null
      } | null
      return { search, selected }
    } catch {
      return { search: null, selected: null }
    }
  })
  const [hotelPeriod, setHotelPeriod] = useState(() => {
    const automatic = readTripPeriod('hotel-period', trip.search)
    return !trip.search?.isOneWay && !getNights(automatic)
      ? readTripPeriod('hotel-period', { isOneWay: true })
      : automatic
  })
  const nights = getNights(hotelPeriod)
  const stayTotal = getRoomStayTotal(selectedRooms, nights)
  const searchParams = trip.search
    ? makeHotelSearchParams(
        trip.search.destination,
        nights ? hotelPeriod : { start: null, end: null },
        trip.search.passengers,
      )
    : {}
  const hotelQuery = useHotelSearchQuery(
    { ...searchParams, hasFreeCancellation: filters.freeCancellation ? true : undefined },
    Boolean(trip.search?.destination),
  )
  const hotelList = hotelQuery.isPlaceholderData ? [] : (hotelQuery.data ?? []).map(mapHotel)
  const filteredHotels = filterHotels(hotelList, { ...filters, freeCancellation: false })
  const selectedHotel =
    hotelList.find((hotel) => hotel.id === savedRoom?.hotelId) ??
    getSelectedHotel(savedRoom) ??
    null
  useEffect(() => {
    const element = loaderRef.current
    if (
      !element ||
      visibleCount >= filteredHotels.length ||
      typeof IntersectionObserver === 'undefined'
    )
      return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting)
        setVisibleCount((count) => Math.min(count + 3, filteredHotels.length))
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [visibleCount, filteredHotels.length])
  const [periodError, setPeriodError] = useState(0)
  const periodRef = useRef<HTMLDivElement>(null)
  const price = getTripFlightPrice()
  const date = (value: string | null | undefined) =>
    value
      ? new Date(`${value}T00:00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
      : 'дата не выбрана'
  const composition = (
    <>
      <FlightPriceRow />
      {selectedRooms.length > 0 && <HotelRoomsPriceRow rooms={selectedRooms} nights={nights} />}
      {selectedRooms.length > 0 && (
        <button
          type="button"
          onClick={() => {
            sessionStorage.removeItem('selected-room')
            setTransferRemoved(clearTransfer())
            setSavedRoom(null)
          }}
          className="mt-2 text-sm font-semibold underline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          Убрать отель
        </button>
      )}
    </>
  )
  return (
    <section className="relative isolate pt-6 pb-4 md:pt-8 lg:pt-10 lg:pb-10">
      <TripBackground />
      <Link
        to="/flights"
        className="mb-4 inline-flex h-10 items-center rounded-xl border border-[#cfd3d8] px-4 text-sm font-semibold hover:bg-[#f5f6f7]"
      >
        Назад
      </Link>
      <div className="rounded-2xl bg-[radial-gradient(circle_at_90%_0%,rgb(255_221_45_/_22%),transparent_42%),linear-gradient(120deg,#fffdf8,#fff9e4)] p-4 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-[22px] leading-7 font-semibold md:text-[28px] md:leading-9 lg:text-[34px] lg:leading-10">
            Выберите отель
          </h1>
          <SkipStepButton
            onClick={() => {
              sessionStorage.removeItem('selected-room')
              if (clearTransfer()) sessionStorage.setItem('transfer-removed-notice', '1')
              setSavedRoom(null)
              void navigate({ to: '/insurance' })
            }}
          />
        </div>
        <p className="mt-1.5 text-[13px] leading-5 text-text-secondary md:mt-2 md:text-sm">
          {trip.search?.destination || 'Направление не выбрано'} ·{' '}
          {trip.search?.isOneWay
            ? formatTripPeriod(hotelPeriod)
            : `${date(trip.search?.departureDate)} - ${date(trip.search?.returnDate)}`}{' '}
          ·{' '}
          {trip.search
            ? trip.search.passengers.adults +
              trip.search.passengers.children +
              trip.search.passengers.infants
            : 0}{' '}
          пассажиров
        </p>
        <BookingSteps current={1} />
      </div>
      {transferRemoved && (
        <p role="status" className="mt-4 rounded-xl bg-[#fff7d6] p-3 text-sm">
          Отель удалён, выбранный трансфер тоже удалён.
        </p>
      )}
      {(trip.search?.isOneWay ||
        (trip.search && !getNights(readTripPeriod('hotel-period', trip.search)))) && (
        <div ref={periodRef}>
          <TripPeriodPicker
            label="Даты проживания"
            minimumNights={1}
            period={hotelPeriod}
            errorAttempt={periodError}
            onChange={(period) => {
              if (period.start !== hotelPeriod.start || period.end !== hotelPeriod.end) {
                sessionStorage.removeItem('selected-room')
                sessionStorage.removeItem('selected-hotel')
                setSavedRoom(null)
                setTransferRemoved(clearTransfer())
              }
              setHotelPeriod(period)
              if (period.start && period.end) setPeriodError(0)
              sessionStorage.setItem('hotel-period', JSON.stringify(period))
            }}
          />
        </div>
      )}
      <div className="mt-3 grid gap-x-8 lg:mt-4 lg:grid-cols-[minmax(0,1fr)_330px] lg:items-start">
        <div className="min-w-0 lg:contents">
          <div className="min-w-0 lg:col-start-1 lg:row-start-1">
            <h2 className="text-xl leading-7 font-semibold md:text-[22px] md:leading-8">
              {filteredHotels.length}{' '}
              {filteredHotels.length === 1
                ? 'отель'
                : filteredHotels.length >= 2 && filteredHotels.length <= 4
                  ? 'отеля'
                  : 'отелей'}
            </h2>
            <div className="relative mt-3 w-fit">
              <FilterTrigger
                setAnchor={setFiltersButton}
                open={filtersOpen}
                count={activeCount}
                controls="hotel-filters-panel"
                onClick={() => setFiltersOpen((open) => !open)}
              />
              {filtersOpen && (
                <HotelFiltersPanel
                  anchor={filtersButton}
                  filters={filters}
                  onChange={updateFilters}
                  onReset={resetFilters}
                  onClose={() => setFiltersOpen(false)}
                />
              )}
            </div>
          </div>
          <div className="min-w-0 lg:col-start-1 lg:row-start-2">
            {hotelQuery.isPending && trip.search?.destination && (
              <p role="status">Загружаем отели...</p>
            )}
            {hotelQuery.isError && (
              <p role="alert">
                Не удалось загрузить отели. {apiErrorMessage(hotelQuery.error)}{' '}
                <button type="button" onClick={() => void hotelQuery.refetch()}>
                  Повторить
                </button>
              </p>
            )}
            <div className="mt-3 flex flex-col gap-2" aria-label="Список отелей">
              {filteredHotels.slice(0, visibleCount).map((hotel) => (
                <HotelCard
                  key={hotel.id}
                  hotel={hotel}
                  nights={nights}
                  selected={selectedHotel?.id === hotel.id}
                  onSelect={setDetailsHotel}
                />
              ))}
            </div>
            {!hotelQuery.isPending && !hotelQuery.isError && filteredHotels.length === 0 && (
              <div className="mt-3 rounded-2xl border border-[#e1e4e8] p-8 text-center">
                <h3 className="text-lg font-semibold">Отели не найдены</h3>
                <p className="mt-2 text-sm text-text-secondary">
                  Измени параметры фильтров или сбрось их.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-4 rounded-xl bg-accent px-4 py-2 text-sm font-semibold"
                >
                  Сбросить фильтры
                </button>
              </div>
            )}
            {visibleCount < filteredHotels.length && (
              <div ref={loaderRef} className="mt-5 flex justify-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((count) => count + 3)}
                  className="h-10 rounded-xl border border-[#cfd3d8] px-5 text-sm font-semibold hover:bg-[#f5f6f7] focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  Показать ещё
                </button>
              </div>
            )}
          </div>
        </div>
        <aside
          ref={summaryRef}
          aria-label="Ваша поездка"
          className="fixed inset-x-0 bottom-0 z-20 border-t border-[#e1e4e8] bg-white p-4 shadow-[0_-6px_20px_rgb(17_17_17_/_8%)] lg:static lg:col-start-2 lg:row-start-2 lg:mt-3 lg:rounded-2xl lg:border lg:p-4 lg:shadow-[0_6px_20px_rgb(17_17_17_/_6%)]"
        >
          <h2 className="hidden text-xl font-semibold lg:block">Ваша поездка</h2>
          {selectedRooms.length > 0 && (
            <p className="hidden text-sm text-text-secondary lg:mt-3 lg:block">
              {selectedHotel?.name}
            </p>
          )}
          <details
            className="lg:hidden"
            onToggle={(event) => setCompositionOpen(event.currentTarget.open)}
          >
            <summary className="cursor-pointer text-sm font-semibold">Состав поездки</summary>
            {compositionOpen && composition}
          </details>
          <div className="hidden lg:block">{composition}</div>
          <div className="mt-3 flex items-center justify-between border-t border-[#e1e4e8] pt-3">
            <strong>Итого</strong>
            <strong>
              {selectedRooms.length > 0 && !nights
                ? 'Укажите даты'
                : formatPrice(price + stayTotal)}
            </strong>
          </div>
        </aside>
      </div>
      <div aria-hidden="true" className="lg:hidden" style={{ height: summaryHeight }} />
      {detailsHotel && (
        <HotelDetailsDialog
          hotel={detailsHotel}
          onClose={() => setDetailsHotel(null)}
          onBeforeChoose={() => {
            if (trip.search && !nights) {
              setPeriodError((count) => count + 1)
              periodRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
              return false
            }
            sessionStorage.setItem('selected-hotel', JSON.stringify(detailsHotel))
            return true
          }}
        />
      )}
    </section>
  )
}

export default HotelSelectionPage
