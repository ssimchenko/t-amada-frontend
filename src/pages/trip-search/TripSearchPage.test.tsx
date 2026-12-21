import { QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { router } from '@/app/router'
import { createAppQueryClient } from '@/shared/api'

const MOCK_CITIES = [
  { name: 'Москва', country: 'Россия' },
  { name: 'Екатеринбург', country: 'Россия' },
  { name: 'Санкт-Петербург', country: 'Россия' },
  { name: 'Сочи', country: 'Россия' },
]

describe('TripSearchPage backend integration', () => {
  beforeEach(() => {
    sessionStorage.clear()
    localStorage.clear()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-03T09:00:00Z'))
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('подгружает города с бэкенда, запускает поиск рейсов и передаёт параметры на /flights', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = new URL(String(input), 'http://localhost')
      if (url.pathname === '/api/v1/flight/cities') {
        const q = url.searchParams.get('query')?.toLowerCase() ?? ''
        const filtered = q
          ? MOCK_CITIES.filter((c) => c.name.toLowerCase().includes(q))
          : MOCK_CITIES
        return new Response(JSON.stringify(filtered), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      if (url.pathname === '/api/v1/flight/search') {
        return new Response('[]', {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      return new Response('Not found', { status: 404 })
    })

    sessionStorage.setItem('selected-flights', JSON.stringify({ outbound: 'old', return: 'old' }))
    sessionStorage.setItem('selected-room', JSON.stringify({ hotelId: 'old' }))
    sessionStorage.setItem('selected-transfer', JSON.stringify({ optionId: 'old' }))

    const queryClient = createAppQueryClient()
    const testRouter = createRouter({
      ...router.options,
      history: createMemoryHistory({ initialEntries: ['/'] }),
    })
    await testRouter.load()

    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={testRouter} />
      </QueryClientProvider>,
    )

    // Pick Сочи as destination from backend suggestions
    const destinationInput = screen.getByRole('combobox', { name: 'Куда' })
    fireEvent.focus(destinationInput)
    const sochiOption = await screen.findByRole('option', { name: /Сочи/ })
    fireEvent.mouseDown(sochiOption.querySelector('button')!)

    // Pick departure & return dates
    fireEvent.click(screen.getByRole('button', { name: /Когда/ }))
    fireEvent.click(screen.getByRole('button', { name: '5 ноября 2026' }))
    fireEvent.click(screen.getByRole('button', { name: '8 ноября 2026' }))

    // Pick passengers & business class
    fireEvent.click(screen.getByRole('button', { name: /Пассажиры и класс/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Увеличить количество детей' }))
    fireEvent.click(screen.getByRole('button', { name: 'Увеличить количество младенцев' }))
    fireEvent.click(screen.getByRole('button', { name: 'Бизнес' }))

    fireEvent.click(screen.getByRole('button', { name: 'Найти билеты' }))

    await waitFor(() => {
      expect(testRouter.state.location.pathname).toBe('/flights')
    })

    // Verify backend search prefetch calls (outbound + return) with backend DTO format
    const searchCalls = fetchSpy.mock.calls
      .map(([input]) => new URL(String(input), 'http://localhost'))
      .filter((url) => url.pathname === '/api/v1/flight/search')

    expect(searchCalls).toHaveLength(2)
    expect(Object.fromEntries(searchCalls[0].searchParams.entries())).toEqual({
      origin: 'Москва',
      destination: 'Сочи',
      date: '2026-11-05',
      flightClass: 'BUSINESS',
      adultsCount: '2',
      childrenCount: '1',
      infantsCount: '1',
    })
    expect(Object.fromEntries(searchCalls[1].searchParams.entries())).toEqual({
      origin: 'Сочи',
      destination: 'Москва',
      date: '2026-11-08',
      flightClass: 'BUSINESS',
      adultsCount: '2',
      childrenCount: '1',
      infantsCount: '1',
    })

    // Verify sessionStorage and localStorage persisted search & cleared stale downstream selections
    expect(JSON.parse(sessionStorage.getItem('trip-search')!)).toEqual({
      origin: 'Москва',
      destination: 'Сочи',
      departureDate: '2026-11-05',
      returnDate: '2026-11-08',
      isOneWay: false,
      passengers: {
        adults: 2,
        children: 1,
        infants: 1,
        travelClass: 'business',
      },
    })
    expect(JSON.parse(localStorage.getItem('last-trip-search')!)).toEqual(
      JSON.parse(sessionStorage.getItem('trip-search')!),
    )
    expect(sessionStorage.getItem('selected-flights')).not.toContain('old')
    expect(sessionStorage.getItem('selected-room')).toBeNull()
    expect(sessionStorage.getItem('selected-transfer')).toBeNull()

    // Verify FlightSelectionPage received and rendered the search params
    expect(
      await screen.findByText(/Москва → Сочи · 5 ноября · 4 пассажиров · бизнес/),
    ).toBeInTheDocument()
  })

  it('восстанавливает последний поиск из localStorage в новой вкладке при пустом sessionStorage', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(MOCK_CITIES), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    localStorage.setItem(
      'last-trip-search',
      JSON.stringify({
        origin: 'Санкт-Петербург',
        destination: 'Сочи',
        departureDate: '2026-11-12',
        returnDate: '2026-11-18',
        isOneWay: false,
        passengers: {
          adults: 3,
          children: 0,
          infants: 0,
          travelClass: 'business',
        },
      }),
    )

    const queryClient = createAppQueryClient()
    const testRouter = createRouter({
      ...router.options,
      history: createMemoryHistory({ initialEntries: ['/'] }),
    })
    await testRouter.load()

    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={testRouter} />
      </QueryClientProvider>,
    )

    expect(screen.getByRole('combobox', { name: 'Откуда' })).toHaveValue('Санкт-Петербург')
    expect(screen.getByRole('combobox', { name: 'Куда' })).toHaveValue('Сочи')
    expect(screen.getByRole('button', { name: /Когда/ })).toHaveTextContent('12 ноября')
    expect(screen.getByRole('button', { name: /Обратно/ })).toHaveTextContent('18 ноября')
    expect(screen.getByRole('button', { name: /Пассажиры и класс/ })).toHaveTextContent(
      '3 пассажира, бизнес',
    )
  })

  it('восстанавливает параметры поиска в sessionStorage при прямом переходе по URL /flights', async () => {
    const testRouter = createRouter({
      ...router.options,
      history: createMemoryHistory({
        initialEntries: [
          '/flights?origin=%D0%9C%D0%BE%D1%81%D0%BA%D0%B2%D0%B0&destination=%D0%A1%D0%BE%D1%87%D0%B8&departureDate=2026-11-15&isOneWay=true&adults=1&children=0&infants=0&travelClass=business',
        ],
      }),
    })
    await testRouter.load()

    const queryClient = createAppQueryClient()
    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={testRouter} />
      </QueryClientProvider>,
    )

    expect(
      await screen.findByText(/Москва → Сочи · 15 ноября · 1 пассажиров · бизнес/),
    ).toBeInTheDocument()
    expect(JSON.parse(sessionStorage.getItem('trip-search')!)).toEqual({
      origin: 'Москва',
      destination: 'Сочи',
      departureDate: '2026-11-15',
      returnDate: null,
      isOneWay: true,
      passengers: {
        adults: 1,
        children: 0,
        infants: 0,
        travelClass: 'business',
      },
    })
  })

  it('автоматически сохраняет этапы поездки в localStorage и восстанавливает их при открытии новой вкладки', async () => {
    sessionStorage.setItem(
      'trip-search',
      JSON.stringify({
        origin: 'Москва',
        destination: 'Сочи',
        departureDate: '2026-11-15',
        returnDate: '2026-11-20',
        isOneWay: false,
        passengers: { adults: 2, children: 0, infants: 0, travelClass: 'economy' },
      }),
    )
    sessionStorage.setItem(
      'selected-flights',
      JSON.stringify({ outbound: 'aeroflot-1', return: 'return-aeroflot-1' }),
    )

    const queryClient = createAppQueryClient()
    const firstTabRouter = createRouter({
      ...router.options,
      history: createMemoryHistory({ initialEntries: ['/hotels'] }),
    })
    await firstTabRouter.load()

    const { unmount } = render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={firstTabRouter} />
      </QueryClientProvider>,
    )

    await waitFor(() => {
      expect(localStorage.getItem('trip-planning-draft')).not.toBeNull()
    })
    unmount()

    sessionStorage.clear()

    const reopenedTabRouter = createRouter({
      ...router.options,
      history: createMemoryHistory({ initialEntries: ['/hotels'] }),
    })
    await reopenedTabRouter.load()

    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={reopenedTabRouter} />
      </QueryClientProvider>,
    )

    expect(JSON.parse(sessionStorage.getItem('trip-search')!).destination).toBe('Сочи')
    expect(JSON.parse(sessionStorage.getItem('selected-flights')!).outbound).toBe('aeroflot-1')
    expect(await screen.findByRole('heading', { name: 'Выберите отель' })).toBeInTheDocument()
  })
})
