import { useId, useRef, useState, type SubmitEvent } from 'react'
import CityField from './CityField'
import DatePicker, { type SelectionMode } from './DatePicker'
import PassengerSelector, { type PassengerSelection } from './PassengerSelector'
import { getMoscowToday } from './moscowDate'
import {
  DEFAULT_PASSENGERS,
  parseSearchDate,
  readSavedTripSearch,
  sanitizePassengerSelection,
  serializeSearchDate,
  type TripSearchData,
} from './tripSearchParams'
import { useTripCityFields } from './useTripCityFields'

type ActivePanel = 'calendar' | 'passengers' | null

const FIELD_BUTTON_CLASS_NAME =
  'flex h-[60px] min-w-0 cursor-pointer flex-col items-start justify-center rounded-xl border border-[#e3e5e8] bg-background-primary p-2 text-left text-text-primary focus-within:border-text-primary focus-visible:border-text-primary focus-visible:outline-none md:h-16 md:px-3 md:py-2.5'
const FIELD_LABEL_CLASS_NAME =
  'w-full overflow-hidden text-ellipsis whitespace-nowrap text-[9px] leading-3 text-text-secondary md:text-[10px] md:leading-[14px]'
const FIELD_VALUE_CLASS_NAME =
  'w-full overflow-hidden text-ellipsis whitespace-nowrap text-xs leading-4 font-semibold md:text-sm md:leading-5'

const dateFormatter = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' })

function formatDate(date: Date | null) {
  return date ? dateFormatter.format(date) : 'Выберите дату'
}

function formatPassengerSummary(passengers: PassengerSelection) {
  const total = passengers.adults + passengers.children + passengers.infants
  const word = total === 1 ? 'пассажир' : total >= 2 && total <= 4 ? 'пассажира' : 'пассажиров'
  const travelClass = passengers.travelClass === 'economy' ? 'эконом' : 'бизнес'
  return `${total} ${word}, ${travelClass}`
}

type TripSearchFormProps = {
  onSearch?: (search: TripSearchData) => void
}

function TripSearchForm({ onSearch }: TripSearchFormProps) {
  const calendarPanelId = useId()
  const passengersPanelId = useId()
  const departureButtonRef = useRef<HTMLButtonElement>(null)
  const returnButtonRef = useRef<HTMLButtonElement>(null)

  const [savedSearch] = useState(readSavedTripSearch)
  const [isOneWay, setIsOneWay] = useState(savedSearch?.isOneWay ?? false)
  const [activePanel, setActivePanel] = useState<ActivePanel>(null)
  const [selectionMode, setSelectionMode] = useState<SelectionMode>('departure')
  const [dateError, setDateError] = useState(false)
  const [dateErrorAttempt, setDateErrorAttempt] = useState(0)
  const [departureDate, setDepartureDate] = useState<Date | null>(() =>
    parseSearchDate(savedSearch?.departureDate),
  )
  const [returnDate, setReturnDate] = useState<Date | null>(() =>
    parseSearchDate(savedSearch?.returnDate),
  )
  const [passengers, setPassengers] = useState<PassengerSelection>(
    savedSearch?.passengers ?? DEFAULT_PASSENGERS,
  )

  const cityFields = useTripCityFields({
    initialOrigin: savedSearch?.origin,
    initialDestination: savedSearch?.destination,
    hasSavedSearch: Boolean(savedSearch),
    onFieldActivate: () => setActivePanel(null),
  })

  async function handleSubmit(evt: SubmitEvent<HTMLFormElement>) {
    evt.preventDefault()

    const resolvedCities = await cityFields.validateAndResolve()
    if (!resolvedCities) return

    const today = getMoscowToday()
    const isDepartureInvalid = !departureDate || departureDate < today
    const isReturnInvalid =
      !isOneWay && (!returnDate || !departureDate || returnDate < departureDate)

    if (isDepartureInvalid || isReturnInvalid) {
      setDateError(true)
      setDateErrorAttempt((count) => count + 1)
      cityFields.closeDropdown()
      setSelectionMode(isDepartureInvalid ? 'departure' : 'return')
      setActivePanel('calendar')
      ;(isDepartureInvalid ? departureButtonRef : returnButtonRef).current?.focus()
      return
    }

    setDateError(false)

    onSearch?.({
      ...resolvedCities,
      departureDate: serializeSearchDate(departureDate),
      returnDate: isOneWay ? null : serializeSearchDate(returnDate),
      isOneWay,
      passengers: sanitizePassengerSelection(passengers),
    })
  }

  function openCalendar(mode: SelectionMode) {
    cityFields.closeDropdown()
    setSelectionMode(mode)
    setActivePanel('calendar')
  }

  function handleDateSelect(date: Date) {
    if (selectionMode === 'departure') {
      setDepartureDate(date)
      setReturnDate(null)
      if (isOneWay) setDateError(false)
      else setSelectionMode('return')
      return
    }
    if (departureDate && date >= departureDate) {
      setReturnDate(date)
      setDateError(false)
    }
  }

  return (
    <section
      className="mt-4 w-full rounded-2xl bg-[radial-gradient(circle_at_88%_8%,rgb(255_221_45_/_32%)_0%,transparent_38%),linear-gradient(135deg,#fffdf8_0%,#fff8dc_100%)] px-4 pt-6 pb-4 md:mt-6 md:rounded-3xl md:p-8 lg:mt-8"
      aria-labelledby="trip-search-title"
    >
      <div className="relative mb-7 flex min-h-[116px] items-center md:min-h-[140px] lg:min-h-[154px]">
        <div className="relative z-10 min-w-0 xl:pr-[300px]">
          <h1
            className="m-0 text-[26px] leading-[1.16] font-semibold tracking-[-0.035em] md:text-[34px] lg:whitespace-nowrap lg:text-[38px] xl:text-[42px]"
            id="trip-search-title"
          >
            Вся поездка начинается{' '}
            <span className="relative inline-block after:absolute after:inset-x-0 after:bottom-0 after:-z-10 after:h-[0.28em] after:rounded-full after:bg-[#ffdd2d]">
              здесь
            </span>
          </h1>
          <p className="mt-3 max-w-[480px] text-sm leading-6 text-text-secondary md:text-base">
            Выберите перелёт, отель и дополнительные услуги в одном заказе
          </p>
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 xl:block"
        >
          <div className="absolute right-0 top-0 h-[112px] w-[240px] rotate-[8deg] rounded-2xl border border-[#eedb8b] bg-[#ffe994]/65" />
          <div className="relative flex h-[112px] w-[240px] -rotate-[4deg] items-center gap-4 rounded-2xl border border-white/90 bg-white/85 px-5 shadow-[0_10px_30px_rgb(121_99_24_/_10%)]">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#ffdd2d] text-[#2b2613]">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-6"
              >
                <path d="m22 2-7.5 20-3.2-8.3L3 10.5 22 2Z" />
                <path d="M11.3 13.7 22 2" />
              </svg>
            </span>
            <span>
              <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#94844c]">
                Путешествие
              </span>
              <span className="mt-1 block text-base font-semibold text-text-primary">
                Всё в одном месте
              </span>
              <span className="mt-1 block text-xs text-text-secondary">Начните с перелёта</span>
            </span>
          </div>
        </div>
      </div>

      <div role="search">
        <form
          className="w-full"
          aria-labelledby="trip-search-title"
          noValidate
          onSubmit={handleSubmit}
        >
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-[1.23fr_1.23fr_1fr_1fr_1.39fr_164px]">
            {(
              [
                { name: 'origin', label: 'Откуда' },
                { name: 'destination', label: 'Куда' },
              ] as const
            ).map(({ name, label }) => (
              <CityField key={name} {...cityFields.getFieldProps(name, label)} />
            ))}

            <button
              ref={departureButtonRef}
              aria-invalid={dateError && !departureDate}
              aria-expanded={activePanel === 'calendar'}
              aria-controls={activePanel === 'calendar' ? calendarPanelId : undefined}
              className={`${FIELD_BUTTON_CLASS_NAME} ${dateError && !departureDate ? 'border-red-500' : ''}`}
              type="button"
              onClick={() => openCalendar('departure')}
            >
              <span
                key={`departure-label-${dateErrorAttempt}`}
                className={`${FIELD_LABEL_CLASS_NAME} ${dateError && !departureDate ? 'motion-safe:animate-[pulse_0.6s_ease-in-out_2]' : ''}`}
              >
                Когда
              </span>
              <span className={FIELD_VALUE_CLASS_NAME}>{formatDate(departureDate)}</span>
            </button>

            <button
              ref={returnButtonRef}
              aria-invalid={dateError && !isOneWay && !returnDate}
              aria-expanded={activePanel === 'calendar'}
              aria-controls={activePanel === 'calendar' ? calendarPanelId : undefined}
              className={`${FIELD_BUTTON_CLASS_NAME} ${dateError && !isOneWay && !returnDate ? 'border-red-500' : ''} disabled:cursor-not-allowed disabled:bg-[#f5f6f7] disabled:opacity-60`}
              type="button"
              onClick={() => openCalendar(departureDate ? 'return' : 'departure')}
              disabled={isOneWay}
            >
              <span
                key={`return-label-${dateErrorAttempt}`}
                className={`${FIELD_LABEL_CLASS_NAME} ${dateError && !isOneWay && !returnDate ? 'motion-safe:animate-[pulse_0.6s_ease-in-out_2]' : ''}`}
              >
                Обратно
              </span>
              <span className={FIELD_VALUE_CLASS_NAME}>{formatDate(returnDate)}</span>
            </button>

            <button
              aria-expanded={activePanel === 'passengers'}
              aria-controls={activePanel === 'passengers' ? passengersPanelId : undefined}
              className={`${FIELD_BUTTON_CLASS_NAME} col-span-2 lg:col-start-5 lg:col-end-6`}
              type="button"
              onClick={() => {
                cityFields.closeDropdown()
                setActivePanel('passengers')
              }}
            >
              <span className={FIELD_LABEL_CLASS_NAME}>Пассажиры и класс</span>
              <span className={FIELD_VALUE_CLASS_NAME}>{formatPassengerSummary(passengers)}</span>
            </button>

            <button
              className="col-span-2 h-[60px] cursor-pointer rounded-xl border-0 bg-accent px-4 text-xs leading-4 font-semibold text-text-primary hover:brightness-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary md:h-16 md:text-sm md:leading-5 lg:col-span-1"
              type="submit"
            >
              Найти билеты
            </button>
          </div>
          {dateError && (
            <p role="alert" className="mt-2 text-sm text-red-700">
              {isOneWay ? 'Выберите дату вылета' : 'Выберите даты вылета и возвращения'}
            </p>
          )}

          <label className="relative mt-3 flex w-fit cursor-pointer items-center gap-2 text-[10px] leading-[14px] md:text-xs md:leading-4">
            <input
              className="peer absolute h-px w-px opacity-0"
              type="checkbox"
              name="oneWay"
              checked={isOneWay}
              onChange={(evt) => {
                const isChecked = evt.target.checked
                setIsOneWay(isChecked)
                setSelectionMode('departure')
                if (isChecked && departureDate) setDateError(false)
              }}
            />
            <span
              className="relative h-[18px] w-8 flex-none rounded-full bg-[#c7cdd4] transition-colors duration-[160ms] after:absolute after:top-0.5 after:left-0.5 after:size-3.5 after:rounded-full after:bg-white after:content-[''] after:transition-transform after:duration-[160ms] peer-checked:bg-accent peer-checked:after:translate-x-3.5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-text-primary"
              aria-hidden="true"
            />
            <span>Билет в одну сторону</span>
          </label>
        </form>
      </div>

      {activePanel === 'calendar' && (
        <div id={calendarPanelId}>
          <DatePicker
            departureDate={departureDate}
            returnDate={returnDate}
            selectionMode={selectionMode}
            onSelect={handleDateSelect}
          />
        </div>
      )}

      {activePanel === 'passengers' && (
        <div id={passengersPanelId}>
          <PassengerSelector value={passengers} onChange={setPassengers} />
        </div>
      )}
    </section>
  )
}

export default TripSearchForm
