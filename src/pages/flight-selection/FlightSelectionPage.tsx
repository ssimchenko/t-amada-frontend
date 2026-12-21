import { apiErrorMessage } from '@/shared/api'
import { useEffect, useRef, useState } from 'react'
import FlightFiltersPanel from './FlightFiltersPanel'
import FlightList from './FlightList'
import { DEFAULT_FLIGHT_FILTERS, filterAndSortFlights, type FlightFilters } from './flightFilters'
import formatPrice from './formatPrice'
import { useFlightSearchQuery } from '@/entities/flight'
import {
  toOutboundFlightSearchParams,
  toReturnFlightSearchParams,
} from '@/features/trip-search/tripSearchParams'
import { mapFlight } from './flightAdapter'
import { readFlightSelection } from './flightSelection'
import type { Flight } from './types'
import BookingSteps from '@/shared/BookingSteps'
import FilterTrigger from '@/shared/FilterTrigger'
import { formatFlightPassengers } from '@/shared/flightPriceDescription'
import { readSavedTripSearch } from '@/features/trip-search/tripSearchParams'

type FlightDirection = 'outbound' | 'return'

function FlightSummary({
  title,
  flight,
  date,
}: {
  title: string
  flight: Flight | undefined
  date: string | null | undefined
}) {
  const formattedDate = date
    ? new Date(`${date}T00:00:00`).toLocaleDateString('ru-RU', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : 'Дата не выбрана'

  return (
    <div className="rounded-xl bg-[#f7f8f9] p-3">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs text-text-secondary">
        <span className="font-semibold text-text-primary">{title}</span>
        <span>{formattedDate}</span>
      </div>
      {flight ? (
        <div className="mt-2">
          <p className="break-words text-sm font-semibold">
            {flight.departure.city} → {flight.arrival.city}
          </p>
          <p className="mt-1 break-words text-xs text-text-secondary">
            {flight.airline} · {flight.departure.time} - {flight.arrival.time}
          </p>
        </div>
      ) : (
        <p className="mt-2 text-sm text-text-secondary">Рейс не выбран</p>
      )}
    </div>
  )
}

function createDefaultFilters(): FlightFilters {
  return { ...DEFAULT_FLIGHT_FILTERS, airlines: [] }
}

function getFlightsCountLabel(count: number) {
  const lastTwoDigits = count % 100
  const lastDigit = count % 10

  if (lastTwoDigits >= 11 && lastTwoDigits <= 14) {
    return `${count} рейсов`
  }

  if (lastDigit === 1) {
    return `${count} рейс`
  }

  if (lastDigit >= 2 && lastDigit <= 4) {
    return `${count} рейса`
  }

  return `${count} рейсов`
}

function getActiveFilterLabels(filters: FlightFilters) {
  const labels: string[] = []

  if (filters.minPrice !== null || filters.maxPrice !== null) {
    if (filters.minPrice !== null && filters.maxPrice !== null) {
      labels.push(
        `${filters.minPrice.toLocaleString('ru-RU')}–${filters.maxPrice.toLocaleString('ru-RU')} ₽`,
      )
    } else if (filters.minPrice !== null) {
      labels.push(`От ${filters.minPrice.toLocaleString('ru-RU')} ₽`)
    } else if (filters.maxPrice !== null) {
      labels.push(`До ${filters.maxPrice.toLocaleString('ru-RU')} ₽`)
    }
  }

  if (filters.stops === 'direct') {
    labels.push('Прямые рейсы')
  }

  if (filters.stops === 'with-stops') {
    labels.push('С пересадками')
  }

  if (filters.baggage === 'with') {
    labels.push('С багажом')
  }

  if (filters.baggage === 'without') {
    labels.push('Без багажа')
  }

  if (filters.airlines.length > 0) {
    labels.push(filters.airlines.join(', '))
  }

  if (filters.sort === 'price-asc') {
    labels.push('Сначала дешевле')
  }

  if (filters.sort === 'price-desc') {
    labels.push('Сначала дороже')
  }

  return labels
}

function FlightSelectionPage({
  onComplete,
  replaceReturn,
}: {
  onComplete?: () => void
  replaceReturn?: boolean
}) {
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
  const [filtersButton, setFiltersButton] = useState<HTMLButtonElement | null>(null)
  /**
   * Параметры поиска, переданные с главного экрана:
   * - readSavedTripSearch() читает объект TripSearchData из sessionStorage['trip-search']
   *   (а при пустом sessionStorage берёт сохранённый поиск из localStorage / URL через router.tsx).
   * - Поля search: origin, destination, departureDate, returnDate, isOneWay,
   *   passengers: { adults, children, infants, travelClass: 'economy' | 'business' }.
   *
   * Для подключения реального API перелётов (GET /api/v1/flight/search) используй:
   * - toOutboundFlightSearchParams(search) / toReturnFlightSearchParams(search) из '@/features/trip-search/tripSearchParams'
   * - useFlightSearchQuery(params, Boolean(search)) из '@/entities/flight'
   *   (запросы уже прогреваются на главной через prefetchQuery при нажатии «Найти билеты»).
   */
  const [search] = useState(() => readSavedTripSearch({ allowPastDates: true }))
  const [isComplete, setIsComplete] = useState(false)
  const [savedFlights] = useState(readFlightSelection)
  const [direction, setDirection] = useState<FlightDirection>(
    replaceReturn && savedFlights.outboundFlight && !search?.isOneWay ? 'return' : 'outbound',
  )
  const [storedOutboundFlight, setSelectedOutboundFlight] = useState<Flight | null>(
    savedFlights.outboundFlight ?? null,
  )
  const [storedReturnFlight, setSelectedReturnFlight] = useState<Flight | null>(
    savedFlights.returnFlight ?? null,
  )
  const hasValidSearch = Boolean(
    search?.origin &&
    search?.destination &&
    search?.departureDate &&
    (search.isOneWay || search.returnDate),
  )
  const outboundParams = search ? toOutboundFlightSearchParams(search) : {}
  const returnParams = search ? toReturnFlightSearchParams(search) : null
  const outboundQuery = useFlightSearchQuery(outboundParams, hasValidSearch)
  const returnQuery = useFlightSearchQuery(
    returnParams ?? {},
    hasValidSearch && Boolean(returnParams),
  )
  const outboundCurrent =
    storedOutboundFlight &&
    outboundQuery.data?.find((flight) => flight.id === storedOutboundFlight.id)
  const returnCurrent =
    storedReturnFlight && returnQuery.data?.find((flight) => flight.id === storedReturnFlight.id)
  const selectedOutboundFlight =
    outboundQuery.isSuccess && !outboundQuery.isPlaceholderData
      ? outboundCurrent
        ? mapFlight(outboundCurrent)
        : null
      : storedOutboundFlight
  const selectedReturnFlight =
    returnQuery.isSuccess && !returnQuery.isPlaceholderData
      ? returnCurrent
        ? mapFlight(returnCurrent)
        : null
      : storedReturnFlight
  useEffect(() => {
    sessionStorage.setItem(
      'selected-flights',
      JSON.stringify({
        outbound: selectedOutboundFlight?.id ?? null,
        return: selectedReturnFlight?.id ?? null,
        outboundFlight: selectedOutboundFlight,
        returnFlight: selectedReturnFlight,
      }),
    )
  }, [selectedOutboundFlight, selectedReturnFlight])
  const [isFiltersOpen, setIsFiltersOpen] = useState(false)
  const [draftFilters, setDraftFilters] = useState<FlightFilters>(createDefaultFilters)
  const [appliedFilters, setAppliedFilters] = useState<FlightFilters>(createDefaultFilters)

  const isOutbound = direction === 'outbound' || Boolean(replaceReturn && !selectedOutboundFlight)
  const query = isOutbound ? outboundQuery : returnQuery
  const flights = query.isPlaceholderData ? [] : (query.data ?? []).map(mapFlight)
  const filteredFlights = filterAndSortFlights(flights, appliedFilters)
  const airlines = Array.from(new Set(flights.map((flight) => flight.airline)))
  const activeFilterLabels = getActiveFilterLabels(appliedFilters)
  const selectedFlightId = (isOutbound ? selectedOutboundFlight : selectedReturnFlight)?.id ?? null
  const selectFlight = (id: string) => {
    const flight = flights.find((item) => item.id === id)
    if (!flight) return
    if (isOutbound) setSelectedOutboundFlight(flight)
    else setSelectedReturnFlight(flight)
  }
  const totalPrice =
    (selectedOutboundFlight?.totalPrice ?? 0) +
    (search?.isOneWay ? 0 : (selectedReturnFlight?.totalPrice ?? 0))
  const formattedTotalPrice = formatPrice(totalPrice)
  const flightPriceDetails = (
    <div className="border-b border-[#e1e4e8] pb-3 text-xs">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-semibold">Авиабилет</span>
        <strong className="shrink-0 whitespace-nowrap text-sm">{formattedTotalPrice}</strong>
      </div>
      {(selectedOutboundFlight || selectedReturnFlight) && (
        <div className="mt-1.5 space-y-1 text-xs leading-4 text-text-secondary">
          {selectedOutboundFlight && (
            <p>Туда: {formatPrice(selectedOutboundFlight.totalPrice ?? 0)}</p>
          )}
          {!search?.isOneWay && selectedReturnFlight && (
            <p>Обратно: {formatPrice(selectedReturnFlight.totalPrice ?? 0)}</p>
          )}
          {search?.passengers && <p>{formatFlightPassengers(search.passengers)}</p>}
        </div>
      )}
    </div>
  )

  function handleContinue() {
    if (isOutbound && selectedFlightId !== null && !search?.isOneWay) {
      setDirection('return')
    } else if (selectedFlightId !== null) {
      if (onComplete) onComplete()
      else setIsComplete(true)
    }
  }

  function handleFilterChange(filters: FlightFilters) {
    setDraftFilters(filters)
    setAppliedFilters(filters)
  }

  function handleResetFilters() {
    const defaultFilters = createDefaultFilters()

    setDraftFilters(defaultFilters)
    setAppliedFilters(defaultFilters)
  }

  return (
    <section className="pt-6 pb-4 md:pt-8 lg:pt-10 lg:pb-10">
      <header>
        {isOutbound && (
          <a
            href="/"
            className="mb-3 inline-flex h-10 items-center justify-center rounded-xl border border-[#cfd3d8] bg-white px-4 text-sm font-semibold text-text-primary transition-colors hover:bg-[#f5f6f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary"
          >
            Назад
          </a>
        )}
        {!isOutbound && (
          <button
            type="button"
            onClick={() => {
              setDirection('outbound')
              setIsComplete(false)
            }}
            className="mb-3 inline-flex h-10 cursor-pointer items-center justify-center rounded-xl border border-[#cfd3d8] bg-white px-4 text-sm font-semibold text-text-primary transition-colors hover:bg-[#f5f6f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary"
          >
            Назад
          </button>
        )}
        <div className="rounded-2xl bg-[radial-gradient(circle_at_90%_0%,rgb(255_221_45_/_22%),transparent_42%),linear-gradient(120deg,#fffdf8,#fff9e4)] p-4 md:p-6">
          <h1 className="text-[22px] leading-7 font-semibold md:text-[28px] md:leading-9 lg:text-[34px] lg:leading-10">
            Выберите рейс {isOutbound ? 'туда' : 'обратно'}
          </h1>

          <p className="mt-1.5 text-[13px] leading-5 text-text-secondary md:mt-2 md:text-sm">
            {search
              ? `${isOutbound ? search.origin : search.destination} → ${isOutbound ? search.destination : search.origin} · ${(() => {
                  const date = isOutbound ? search.departureDate : search.returnDate
                  return date
                    ? new Date(`${date}T00:00:00`).toLocaleDateString('ru-RU', {
                        day: 'numeric',
                        month: 'long',
                      })
                    : 'Дата не выбрана'
                })()} · ${search.passengers.adults + search.passengers.children + search.passengers.infants} пассажиров · ${search.passengers.travelClass === 'business' ? 'бизнес' : 'эконом'}`
              : isOutbound
                ? 'Москва → Сочи · 12 октября · 2 взрослых · эконом'
                : 'Сочи → Москва · 18 октября · 2 взрослых · эконом'}
          </p>

          <BookingSteps
            current={0}
            flightsComplete={Boolean(
              selectedOutboundFlight && (search?.isOneWay || selectedReturnFlight),
            )}
          />
        </div>
      </header>

      <div className="mt-3 grid gap-x-8 lg:mt-4 lg:grid-cols-[minmax(0,1fr)_330px] lg:items-start">
        <div className="min-w-0 lg:contents">
          <div className="min-w-0 lg:col-start-1 lg:row-start-1">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-xl leading-7 font-semibold md:text-[22px] md:leading-8">
                {getFlightsCountLabel(filteredFlights.length)}
              </h2>

              <div
                className="flex min-w-0 items-center gap-1.5 text-xs leading-4 font-semibold text-text-primary md:gap-2 md:text-[13px]"
                aria-label={
                  search
                    ? `${isOutbound ? search.origin : search.destination} → ${isOutbound ? search.destination : search.origin}`
                    : isOutbound
                      ? 'Москва → Сочи'
                      : 'Сочи → Москва'
                }
              >
                <span className="truncate">
                  {search
                    ? isOutbound
                      ? search.origin
                      : search.destination
                    : isOutbound
                      ? 'Москва'
                      : 'Сочи'}
                </span>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 76 20"
                  fill="none"
                  className="h-5 w-10 shrink-0 sm:w-[76px]"
                >
                  <path
                    d="M5 15C20 15 20 5 38 5S56 15 71 5"
                    stroke="#b79532"
                    strokeWidth="1.5"
                    strokeDasharray="3 4"
                    strokeLinecap="round"
                  />
                  <circle cx="5" cy="15" r="3" fill="#ffdd2d" stroke="#b79532" />
                  <circle cx="71" cy="5" r="3" fill="#ffdd2d" stroke="#b79532" />
                </svg>
                <span className="truncate">
                  {search
                    ? isOutbound
                      ? search.destination
                      : search.origin
                    : isOutbound
                      ? 'Сочи'
                      : 'Москва'}
                </span>
              </div>
            </div>

            <div className="relative mt-3 w-fit">
              <FilterTrigger
                setAnchor={setFiltersButton}
                open={isFiltersOpen}
                count={activeFilterLabels.length}
                controls="flight-filters-panel"
                onClick={() => setIsFiltersOpen((isOpen) => !isOpen)}
              />

              {isFiltersOpen && (
                <FlightFiltersPanel
                  anchor={filtersButton}
                  filters={draftFilters}
                  airlines={airlines}
                  onChange={handleFilterChange}
                  onReset={handleResetFilters}
                  onClose={() => setIsFiltersOpen(false)}
                />
              )}
            </div>

            {activeFilterLabels.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Активные фильтры">
                {activeFilterLabels.map((filter) => (
                  <span
                    className="inline-flex items-center gap-1 rounded-lg bg-[#f1f2f3] px-2.5 py-1.5 text-[11px] leading-3 text-text-secondary"
                    key={filter}
                  >
                    {filter}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="mt-2 min-w-0 lg:col-start-1 lg:row-start-2">
            {!hasValidSearch ? (
              <p role="alert">Вернитесь на главную и укажите параметры поиска.</p>
            ) : query.isPending || query.isPlaceholderData ? (
              <FlightList flights={[]} selectedFlightId={null} onSelect={selectFlight} isLoading />
            ) : query.isError ? (
              <div role="alert">
                Не удалось загрузить рейсы. {apiErrorMessage(query.error)}{' '}
                <button type="button" onClick={() => void query.refetch()}>
                  Повторить
                </button>
              </div>
            ) : filteredFlights.length > 0 ? (
              <FlightList
                key={`${direction}-${JSON.stringify(appliedFilters)}`}
                flights={filteredFlights}
                selectedFlightId={selectedFlightId}
                onSelect={selectFlight}
                groupPrice={!!search}
                payingPassengers={
                  search
                    ? search.passengers.adults +
                      search.passengers.children +
                      search.passengers.infants
                    : 1
                }
                date={isOutbound ? search?.departureDate : search?.returnDate}
              />
            ) : (
              <div className="rounded-2xl border border-[#e1e4e8] bg-white px-5 py-12 text-center">
                <h3 className="text-lg font-semibold">Рейсы не найдены</h3>
                <p className="mt-2 text-sm text-text-secondary">
                  {activeFilterLabels.length
                    ? 'Измени параметры фильтров или сбрось их.'
                    : 'Попробуйте изменить маршрут или дату.'}
                </p>
                {activeFilterLabels.length > 0 && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="mt-4 rounded-xl bg-accent px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    Сбросить фильтры
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <aside
          ref={summaryRef}
          className="fixed inset-x-0 bottom-0 z-20 border-t border-[#e1e4e8] bg-white py-3 shadow-[0_-6px_20px_rgb(17_17_17_/_8%)] lg:static lg:col-start-2 lg:row-start-2 lg:mt-2 lg:rounded-2xl lg:border lg:p-4 lg:shadow-[0_6px_20px_rgb(17_17_17_/_6%)]"
        >
          <div className="mx-auto w-[calc(100%_-_36px)] md:w-[calc(100%_-_64px)] lg:w-auto">
            <h2 className="hidden text-xl leading-7 font-semibold lg:block">Ваша поездка</h2>
            <details
              className="mb-3 lg:hidden"
              onToggle={(event) => setCompositionOpen(event.currentTarget.open)}
            >
              <summary className="cursor-pointer text-sm font-semibold">Состав поездки</summary>
              {compositionOpen && <div className="mt-3">{flightPriceDetails}</div>}
            </details>

            <div className="mt-3 hidden space-y-2 text-sm lg:block" aria-label="Выбранные рейсы">
              <FlightSummary
                title="Туда"
                flight={selectedOutboundFlight ?? undefined}
                date={search?.departureDate}
              />
              {!search?.isOneWay && (
                <FlightSummary
                  title="Обратно"
                  flight={selectedReturnFlight ?? undefined}
                  date={search?.returnDate}
                />
              )}
            </div>

            <div className="mt-4 hidden lg:block">{flightPriceDetails}</div>

            <div className="flex min-w-0 flex-1 items-center gap-4 lg:mt-3 lg:block">
              <div className="flex min-w-0 flex-1 flex-col items-start justify-center lg:mb-3 lg:flex-row lg:items-center lg:justify-between">
                <strong className="text-[10px] leading-3 sm:text-sm">Итого</strong>
                <strong className="text-sm leading-5 sm:text-base">{formattedTotalPrice}</strong>
              </div>

              <button
                className="h-10 flex-none cursor-pointer rounded-xl border-0 bg-accent px-5 text-sm font-semibold text-text-primary hover:brightness-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary disabled:cursor-not-allowed disabled:bg-[#e7e9ec] disabled:text-text-secondary disabled:hover:brightness-100 lg:w-full"
                type="button"
                disabled={
                  query.isPending ||
                  query.isError ||
                  query.isPlaceholderData ||
                  selectedFlightId === null ||
                  !filteredFlights.some((flight) => flight.id === selectedFlightId)
                }
                onClick={handleContinue}
              >
                Продолжить
              </button>
              {isComplete && (
                <p role="status" className="text-sm">
                  Рейсы выбраны. Следующий этап пока недоступен.
                </p>
              )}
            </div>
          </div>
        </aside>
      </div>
      <div aria-hidden="true" className="lg:hidden" style={{ height: summaryHeight }} />
    </section>
  )
}

export default FlightSelectionPage
