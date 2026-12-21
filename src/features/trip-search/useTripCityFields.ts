import { useQueryClient } from '@tanstack/react-query'
import { useMemo, useRef, useState, type RefObject } from 'react'
import { flightCitiesQueryOptions, useFlightCitiesQuery, type FlightCity } from '@/entities/flight'

export type CityFieldKey = 'origin' | 'destination'
type CityFieldPair<T> = Record<CityFieldKey, T>

const EMPTY_CITIES: FlightCity[] = []
const CITY_NOT_IN_LIST_ERROR = 'Выберите город из предложенного списка'
const CITIES_LOAD_ERROR = 'Не удалось загрузить список городов с сервера'
const SAME_CITY_ERROR = 'Города «Откуда» и «Куда» должны отличаться'

function resolveCityName(
  rawValue: string,
  confirmedName: string | null,
  knownCities: Map<string, string>,
): string | null {
  const trimmed = rawValue.trim()
  if (!trimmed) return null
  if (confirmedName && confirmedName.toLowerCase() === trimmed.toLowerCase()) return confirmedName
  return knownCities.get(trimmed.toLowerCase()) ?? null
}

function missingCityMessage(isError: boolean, knownCount: number) {
  return isError && knownCount === 0 ? CITIES_LOAD_ERROR : CITY_NOT_IN_LIST_ERROR
}

type UseTripCityFieldsOptions = {
  initialOrigin?: string
  initialDestination?: string
  hasSavedSearch: boolean
  onFieldActivate: () => void
}

export function useTripCityFields({
  initialOrigin,
  initialDestination,
  hasSavedSearch,
  onFieldActivate,
}: UseTripCityFieldsOptions) {
  const queryClient = useQueryClient()
  const cityRefs: CityFieldPair<RefObject<HTMLInputElement | null>> = {
    origin: useRef<HTMLInputElement>(null),
    destination: useRef<HTMLInputElement>(null),
  }

  const [cityValues, setCityValues] = useState<CityFieldPair<string>>({
    origin: initialOrigin || 'Москва',
    destination: initialDestination || 'Екатеринбург',
  })
  const [editedCities, setEditedCities] = useState<CityFieldPair<boolean>>({
    origin: false,
    destination: false,
  })
  const [confirmedCities, setConfirmedCities] = useState<CityFieldPair<string | null>>({
    origin: null,
    destination: null,
  })
  const [cityErrors, setCityErrors] = useState<CityFieldPair<string | null>>({
    origin: null,
    destination: null,
  })
  const [activeCityField, setActiveCityField] = useState<CityFieldKey | null>(null)
  const [cityQuery, setCityQuery] = useState('')

  const {
    data: directoryData,
    isLoading: isDirectoryLoading,
    isError: isDirectoryError,
  } = useFlightCitiesQuery({ limit: 50 }, true)

  const hasSearchQuery = cityQuery.trim().length > 0
  const {
    data: searchData,
    isFetching: isSearchFetching,
    isError: isSearchError,
    isPlaceholderData: isSearchPlaceholder,
  } = useFlightCitiesQuery(
    { query: cityQuery, limit: 50 },
    activeCityField !== null && hasSearchQuery,
  )

  const directoryCities = directoryData ?? EMPTY_CITIES
  const dropdownCities = hasSearchQuery
    ? isSearchPlaceholder && isSearchFetching
      ? EMPTY_CITIES
      : (searchData ?? EMPTY_CITIES)
    : directoryCities

  const knownCityMap = useMemo(() => {
    const map = new Map<string, string>()
    for (const city of directoryCities) map.set(city.name.toLowerCase(), city.name)
    if (!isSearchPlaceholder && searchData) {
      for (const city of searchData) map.set(city.name.toLowerCase(), city.name)
    }
    if (confirmedCities.origin) {
      map.set(confirmedCities.origin.toLowerCase(), confirmedCities.origin)
    }
    if (confirmedCities.destination) {
      map.set(confirmedCities.destination.toLowerCase(), confirmedCities.destination)
    }
    return map
  }, [confirmedCities, directoryCities, isSearchPlaceholder, searchData])

  const effectiveCities = useMemo<CityFieldPair<string>>(() => {
    const origin =
      !editedCities.origin &&
      !hasSavedSearch &&
      directoryCities.length > 0 &&
      !directoryCities.some((c) => c.name.toLowerCase() === 'москва')
        ? directoryCities[0].name
        : cityValues.origin

    const destination =
      !editedCities.destination &&
      !hasSavedSearch &&
      directoryCities.length > 1 &&
      !directoryCities.some((c) => c.name.toLowerCase() === 'екатеринбург')
        ? (directoryCities.find((c) => c.name.toLowerCase() !== origin.toLowerCase())?.name ?? '')
        : cityValues.destination

    return { origin, destination }
  }, [cityValues, directoryCities, editedCities, hasSavedSearch])

  function applyCityErrors(
    field: CityFieldKey,
    resolvedName: string,
    otherField: CityFieldKey,
    otherResolved: string | null,
  ) {
    const isSame =
      otherResolved !== null && otherResolved.toLowerCase() === resolvedName.toLowerCase()
    setCityErrors((prev) => ({
      ...prev,
      [field]: field === 'destination' && isSame ? SAME_CITY_ERROR : null,
      ...(otherField === 'destination'
        ? {
            destination: isSame
              ? SAME_CITY_ERROR
              : prev.destination === SAME_CITY_ERROR
                ? null
                : prev.destination,
          }
        : {}),
    }))
  }

  function handleFocus(field: CityFieldKey) {
    onFieldActivate()
    setActiveCityField(field)
    const value = effectiveCities[field]
    const resolved = resolveCityName(value, confirmedCities[field], knownCityMap)
    const isUntouchedDefault = !editedCities[field] && Boolean(value.trim())
    setCityQuery(resolved || isUntouchedDefault ? '' : value)
  }

  function handleChange(field: CityFieldKey, nextValue: string) {
    setEditedCities((prev) => ({ ...prev, [field]: true }))
    setCityValues((prev) => ({ ...prev, [field]: nextValue }))
    setConfirmedCities((prev) => ({ ...prev, [field]: null }))
    setCityErrors((prev) => ({
      ...prev,
      [field]: null,
      destination: prev.destination === SAME_CITY_ERROR ? null : prev.destination,
    }))
    onFieldActivate()
    setActiveCityField(field)
    setCityQuery(nextValue)
  }

  function handleSelect(field: CityFieldKey, city: FlightCity) {
    const otherField: CityFieldKey = field === 'origin' ? 'destination' : 'origin'
    const otherResolved = resolveCityName(
      effectiveCities[otherField],
      confirmedCities[otherField],
      knownCityMap,
    )
    setEditedCities((prev) => ({ ...prev, [field]: true }))
    setCityValues((prev) => ({ ...prev, [field]: city.name }))
    setConfirmedCities((prev) => ({ ...prev, [field]: city.name }))
    applyCityErrors(field, city.name, otherField, otherResolved)
    setActiveCityField((prev) => (prev === field ? null : prev))
    setCityQuery('')
  }

  function handleBlur(field: CityFieldKey) {
    const rawValue = effectiveCities[field]
    const resolved = resolveCityName(rawValue, confirmedCities[field], knownCityMap)
    if (resolved) {
      const otherField: CityFieldKey = field === 'origin' ? 'destination' : 'origin'
      const otherResolved = resolveCityName(
        effectiveCities[otherField],
        confirmedCities[otherField],
        knownCityMap,
      )
      setCityValues((prev) => ({ ...prev, [field]: resolved }))
      setConfirmedCities((prev) => ({ ...prev, [field]: resolved }))
      applyCityErrors(field, resolved, otherField, otherResolved)
      return
    }

    const isWaitingForSearch = hasSearchQuery && isSearchFetching
    if (!rawValue.trim() || (!isWaitingForSearch && !isDirectoryLoading)) {
      setCityErrors((prev) => ({
        ...prev,
        [field]: missingCityMessage(isDirectoryError, knownCityMap.size),
      }))
    }
  }

  function failCityField(field: CityFieldKey, message: string, query: string) {
    setCityErrors((prev) => ({ ...prev, [field]: message }))
    onFieldActivate()
    setActiveCityField(field)
    setCityQuery(query)
    cityRefs[field].current?.focus()
  }

  async function validateAndResolve(): Promise<{ origin: string; destination: string } | null> {
    const knownCities = new Map(knownCityMap)
    if (isDirectoryLoading && knownCities.size === 0) {
      try {
        const fetched = await queryClient.ensureQueryData(flightCitiesQueryOptions({ limit: 50 }))
        for (const city of fetched) knownCities.set(city.name.toLowerCase(), city.name)
      } catch {
        // Handled by validation below.
      }
    }

    const origin = resolveCityName(effectiveCities.origin, confirmedCities.origin, knownCities)
    if (!origin) {
      failCityField(
        'origin',
        missingCityMessage(isDirectoryError, knownCities.size),
        effectiveCities.origin,
      )
      return null
    }

    const destination = resolveCityName(
      effectiveCities.destination,
      confirmedCities.destination,
      knownCities,
    )
    if (!destination) {
      failCityField(
        'destination',
        missingCityMessage(isDirectoryError, knownCities.size),
        effectiveCities.destination,
      )
      return null
    }

    if (origin.toLowerCase() === destination.toLowerCase()) {
      failCityField('destination', SAME_CITY_ERROR, '')
      return null
    }

    setCityErrors({ origin: null, destination: null })
    return { origin, destination }
  }

  function getFieldProps(field: CityFieldKey, label: string) {
    return {
      label,
      name: field,
      value: effectiveCities[field],
      cities: dropdownCities,
      isFetching: hasSearchQuery ? isSearchFetching : isDirectoryLoading,
      isError: hasSearchQuery ? isSearchError : isDirectoryError,
      isOpen: activeCityField === field,
      error: cityErrors[field],
      inputRef: cityRefs[field],
      onOpen: () => handleFocus(field),
      onClose: () => setActiveCityField((prev) => (prev === field ? null : prev)),
      onBlurField: () => handleBlur(field),
      onChange: (nextValue: string) => handleChange(field, nextValue),
      onSelectCity: (city: FlightCity) => handleSelect(field, city),
    }
  }

  return {
    getFieldProps,
    closeDropdown: () => setActiveCityField(null),
    validateAndResolve,
  }
}
