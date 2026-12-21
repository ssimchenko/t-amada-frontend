import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import TransferPage from './TransferPage'
import TripReviewPage from '@/pages/trip-review/TripReviewPage'

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
  useNavigate: () => navigate,
}))

const oneWayDtos = [
  {
    id: 'veh-ow-1',
    model: 'Skoda Octavia (Standard)',
    city: 'Сочи',
    vehicleClass: 'STANDARD',
    vehicleTypeName: 'Седан',
    capacity: 3,
    maxPassengers: 4,
    baggageCapacityInfo: '2 больших чемодана',
    transferRouteType: 'ONE_WAY',
    price: '1500.00',
  },
  {
    id: 'veh-ow-2',
    model: 'Hyundai H-1 (Family Minivan)',
    city: 'Сочи',
    vehicleClass: 'MINIVAN',
    vehicleTypeName: 'Минивэн',
    capacity: 2,
    maxPassengers: 7,
    baggageCapacityInfo: 'до 6 чемоданов, детские кресла по запросу',
    transferRouteType: 'ONE_WAY',
    price: '3000.00',
  },
]

const roundTripDtos = [
  {
    id: 'veh-rt-1',
    model: 'Skoda Octavia (Standard)',
    city: 'Сочи',
    vehicleClass: 'STANDARD',
    vehicleTypeName: 'Седан',
    capacity: 3,
    maxPassengers: 4,
    baggageCapacityInfo: '2 больших чемодана',
    transferRouteType: 'ROUND_TRIP',
    price: '2800.00',
  },
  {
    id: 'veh-rt-2',
    model: 'Hyundai H-1 (Family Minivan)',
    city: 'Сочи',
    vehicleClass: 'MINIVAN',
    vehicleTypeName: 'Минивэн',
    capacity: 2,
    maxPassengers: 7,
    baggageCapacityInfo: 'до 6 чемоданов, детские кресла по запросу',
    transferRouteType: 'ROUND_TRIP',
    price: '5400.00',
  },
]

function seedFullTrip() {
  sessionStorage.setItem(
    'trip-search',
    JSON.stringify({
      origin: 'Москва',
      destination: 'Сочи',
      departureDate: '2026-12-10',
      returnDate: '2026-12-15',
      isOneWay: false,
      passengers: { adults: 2, children: 1, infants: 0, travelClass: 'economy' },
    }),
  )
  sessionStorage.setItem(
    'selected-flights',
    JSON.stringify({
      outbound: 'flight-1',
      return: 'flight-2',
      outboundFlight: {
        id: 'flight-1',
        airline: 'Аэрофлот',
        code: 'SU-1',
        departure: { city: 'Москва', airport: 'SVO', time: '09:00' },
        arrival: { city: 'Сочи', airport: 'AER', time: '12:30' },
        duration: '3 ч 30 мин',
        stops: [],
        baggage: '23 кг',
        travelClass: 'economy',
        price: 10000,
        totalPrice: 27000,
      },
      returnFlight: {
        id: 'flight-2',
        airline: 'Аэрофлот',
        code: 'SU-2',
        departure: { city: 'Сочи', airport: 'AER', time: '15:00' },
        arrival: { city: 'Москва', airport: 'SVO', time: '18:30' },
        duration: '3 ч 30 мин',
        stops: [],
        baggage: '23 кг',
        travelClass: 'economy',
        price: 10000,
        totalPrice: 27000,
      },
    }),
  )
  const hotel = {
    id: 'hotel-1',
    name: 'Radisson Blu Resort',
    address: 'ул. Голубая, 1А',
    city: 'Сочи',
    stars: 5,
    description: 'Сочи, у моря',
    details: '',
    amenities: [],
    price: 8500,
    image: '',
    breakfast: true,
  }
  const room = {
    id: 'room-1',
    name: 'Стандарт двухместный',
    capacity: 3,
    amenities: [],
    price: 8500,
    totalPrice: 42500,
  }
  sessionStorage.setItem(
    'selected-room',
    JSON.stringify({
      hotelId: hotel.id,
      hotel,
      checkIn: '2026-12-10',
      checkOut: '2026-12-15',
      rooms: [{ roomId: room.id, quantity: 1, room }],
    }),
  )
  sessionStorage.setItem('hotel-period', JSON.stringify({ start: '2026-12-10', end: '2026-12-15' }))
}

function renderTransferPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <TransferPage />
    </QueryClientProvider>,
  )
}

describe('API трансферов', () => {
  beforeEach(() => {
    sessionStorage.clear()
    localStorage.clear()
    navigate.mockClear()
    seedFullTrip()
  })

  afterEach(() => vi.restoreAllMocks())

  it('передаёт данные рейса, отеля и пассажиров, показывает загрузку и варианты из API', async () => {
    let resolveRequest!: (value: Response) => void
    const pendingPromise = new Promise<Response>((resolve) => {
      resolveRequest = resolve
    })
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(pendingPromise)

    renderTransferPage()

    expect(screen.getByText('Загружаем трансферы...')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Продолжить' })).toBeDisabled()

    resolveRequest(new Response(JSON.stringify(oneWayDtos), { status: 200 }))

    const card = await screen.findByRole('article', { name: 'Skoda Octavia (Standard)' })
    expect(card).toHaveTextContent('Седан · До 4 пассажиров')
    expect(card).toHaveTextContent('2 больших чемодана')
    expect(card).toHaveTextContent('1 500 ₽')
    expect(screen.getByLabelText('Маршрут трансфера')).toHaveTextContent(
      'Аэропорт Сочи, AER → Radisson Blu Resort',
    )
    expect(screen.getByLabelText('Маршрут трансфера')).toHaveTextContent('ул. Голубая, 1А')

    const url = new URL(String(fetchMock.mock.calls[0][0]), 'http://localhost')
    expect(url.pathname).toBe('/api/v1/transfer/search')
    expect(url.searchParams.get('city')).toBe('Сочи')
    expect(url.searchParams.get('pickupLocation')).toBe('Аэропорт Сочи, AER')
    expect(url.searchParams.get('dropoffLocation')).toBe('Radisson Blu Resort, ул. Голубая, 1А')
    expect(url.searchParams.get('passengersCount')).toBe('3')
    expect(url.searchParams.get('routeType')).toBe('ONE_WAY')
  })

  it('переключает направление туда и обратно, загружает ROUND_TRIP цены и сохраняет выбор для Review', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = new URL(String(input), 'http://localhost')
      const routeType = url.searchParams.get('routeType')
      return new Response(JSON.stringify(routeType === 'ROUND_TRIP' ? roundTripDtos : oneWayDtos), {
        status: 200,
      })
    })

    const view = renderTransferPage()

    fireEvent.click(await screen.findByRole('article', { name: 'Skoda Octavia (Standard)' }))
    await waitFor(() =>
      expect(JSON.parse(sessionStorage.getItem('selected-transfer')!).optionId).toBe('veh-ow-1'),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Из аэропорта и обратно' }))

    await waitFor(() => {
      const saved = JSON.parse(sessionStorage.getItem('selected-transfer') || 'null')
      expect(saved?.optionId).toBe('veh-rt-1')
      expect(saved?.roundTrip).toBe(true)
      expect(saved?.option?.price).toBe(2800)
    })

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(screen.getByLabelText('Ваша поездка')).toHaveTextContent('В отель и обратно: 2 800 ₽')
    expect(screen.getByLabelText('Ваша поездка')).toHaveTextContent('99 300 ₽')

    fireEvent.click(screen.getByRole('button', { name: 'Продолжить' }))
    expect(navigate).toHaveBeenCalledWith({ to: '/passengers' })

    view.unmount()

    const reviewClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={reviewClient}>
        <TripReviewPage />
      </QueryClientProvider>,
    )
    const reviewTransfer = screen.getByRole('heading', { name: 'Трансфер' }).closest('article')!
    expect(
      within(reviewTransfer).getByText('Skoda Octavia (Standard) · ул. Голубая, 1А'),
    ).toBeInTheDocument()
    expect(within(reviewTransfer).getByText(/14:30/)).toBeInTheDocument()
    expect(within(reviewTransfer).getByText(/11:00/)).toBeInTheDocument()
    expect(screen.getByText('В отель и обратно: 2 800 ₽')).toBeInTheDocument()
  })

  it('показывает пустое состояние, когда подходящие варианты не найдены', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('[]', { status: 200 }))

    renderTransferPage()

    expect(await screen.findByText('Нет подходящих вариантов трансфера.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Продолжить' })).toBeDisabled()
  })

  it('обрабатывает ошибку запроса и позволяет повторить загрузку', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new Error('network error'))
      .mockResolvedValueOnce(new Response(JSON.stringify(oneWayDtos), { status: 200 }))

    renderTransferPage()

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Не удалось загрузить трансферы')
    expect(screen.getByRole('button', { name: 'Продолжить' })).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))

    expect(
      await screen.findByRole('article', { name: 'Skoda Octavia (Standard)' }),
    ).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('обновляет цену сохранённого трансфера после повторного запроса к API', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify(oneWayDtos), { status: 200 }))

    const view = renderTransferPage()
    fireEvent.click(await screen.findByRole('article', { name: 'Skoda Octavia (Standard)' }))
    await waitFor(() =>
      expect(JSON.parse(sessionStorage.getItem('selected-transfer')!).option.price).toBe(1500),
    )
    view.unmount()

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify([{ ...oneWayDtos[0], price: '1850.00' }, oneWayDtos[1]]), {
        status: 200,
      }),
    )

    renderTransferPage()
    await waitFor(() =>
      expect(JSON.parse(sessionStorage.getItem('selected-transfer')!).option.price).toBe(1850),
    )
  })
})
