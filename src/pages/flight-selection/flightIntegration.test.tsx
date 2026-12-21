import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import FlightSelectionPage from './FlightSelectionPage'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))

const dto = {
  id: 'real-flight-1',
  flightNumber: 'SU-1',
  airlineCode: 'SU',
  airlineName: 'Аэрофлот',
  departureCity: 'Москва',
  arrivalCity: 'Сочи',
  departureAirport: 'SVO',
  arrivalAirport: 'AER',
  departureTime: '2026-12-03T05:30:00Z',
  arrivalTime: '2026-12-03T09:00:00Z',
  durationMinutes: 210,
  departureUtcOffsetMinutes: 180,
  arrivalUtcOffsetMinutes: 180,
  arrivalDayOffset: 0,
  stopsCount: 0,
  stops: [],
  segmentMinutes: [210],
  hasBaggage: true,
  baggageWeightKg: 23,
  flightClass: 'ECONOMY',
  availableSeats: 10,
  price: '10000.00',
  totalPrice: '27000.00',
}
function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <FlightSelectionPage />
    </QueryClientProvider>,
  )
}
describe('API рейсов', () => {
  beforeEach(() => {
    sessionStorage.clear()
    localStorage.clear()
    sessionStorage.setItem(
      'trip-search',
      JSON.stringify({
        origin: 'Москва',
        destination: 'Сочи',
        departureDate: '2026-12-03',
        returnDate: null,
        isOneWay: true,
        passengers: { adults: 2, children: 1, infants: 0, travelClass: 'economy' },
      }),
    )
  })
  afterEach(() => vi.restoreAllMocks())
  it('передаёт параметры, показывает цену API и сохраняет выбранный рейс', async () => {
    const request = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify([dto]), { status: 200 }))
    renderPage()
    await screen.findByRole('article', { name: 'Рейс Аэрофлот' })
    expect(screen.getByText('SU-1')).toBeInTheDocument()
    expect(screen.getAllByText('03.12.26')).toHaveLength(2)
    expect(screen.getByText('08:30')).toBeInTheDocument()
    expect(screen.getByText('27 000 ₽')).toBeInTheDocument()
    const url = new URL(String(request.mock.calls[0][0]), 'http://localhost')
    expect(url.searchParams.get('adultsCount')).toBe('2')
    expect(url.searchParams.get('childrenCount')).toBe('1')
    expect(url.searchParams.get('flightClass')).toBe('ECONOMY')
    fireEvent.click(screen.getByRole('article', { name: 'Рейс Аэрофлот' }))
    await waitFor(() =>
      expect(
        JSON.parse(sessionStorage.getItem('selected-flights')!).outboundFlight.totalPrice,
      ).toBe(27000),
    )
  })
  it('показывает ошибку сервера', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'))
    renderPage()
    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось загрузить рейсы')
  })
  it('показывает местные даты при перелёте через полночь и смене часового пояса', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify([
          {
            ...dto,
            departureTime: '2026-12-03T20:30:00Z',
            arrivalTime: '2026-12-03T23:00:00Z',
            arrivalUtcOffsetMinutes: 300,
            arrivalDayOffset: 1,
          },
        ]),
        { status: 200 },
      ),
    )
    renderPage()
    expect(await screen.findByText('03.12.26')).toBeInTheDocument()
    expect(screen.getByText('04.12.26')).toBeInTheDocument()
    expect(screen.queryByText('+1 день')).not.toBeInTheDocument()
  })
  it('показывает карточку, если номер рейса отсутствует', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify([{ ...dto, flightNumber: null }]), { status: 200 }),
    )
    renderPage()
    expect(await screen.findByRole('article', { name: 'Рейс Аэрофлот' })).toBeInTheDocument()
    expect(screen.queryByText('SU-1')).not.toBeInTheDocument()
  })
  it('выбирает обратный рейс и передаёт обе суммы дальше', async () => {
    sessionStorage.setItem(
      'trip-search',
      JSON.stringify({
        origin: 'Москва',
        destination: 'Сочи',
        departureDate: '2026-12-03',
        returnDate: '2026-12-05',
        isOneWay: false,
        passengers: { adults: 2, children: 1, infants: 0, travelClass: 'economy' },
      }),
    )
    const inbound = {
      ...dto,
      id: 'real-flight-2',
      flightNumber: 'SU-2',
      airlineName: 'Обратный',
      departureCity: 'Сочи',
      arrivalCity: 'Москва',
      departureAirport: 'AER',
      arrivalAirport: 'SVO',
      departureTime: '2026-12-05T05:30:00Z',
      arrivalTime: '2026-12-05T09:00:00Z',
      totalPrice: '30000.00',
    }
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = new URL(String(input), 'http://localhost')
      return new Response(
        JSON.stringify(url.searchParams.get('origin') === 'Сочи' ? [inbound] : [dto]),
        { status: 200 },
      )
    })
    renderPage()
    fireEvent.click(await screen.findByRole('article', { name: 'Рейс Аэрофлот' }))
    fireEvent.click(screen.getByRole('button', { name: 'Продолжить' }))
    fireEvent.click(await screen.findByRole('article', { name: 'Рейс Обратный' }))
    expect(screen.getByText('SU-2')).toBeInTheDocument()
    expect(screen.getAllByText('05.12.26')).toHaveLength(2)
    await waitFor(() => {
      const selection = JSON.parse(sessionStorage.getItem('selected-flights')!)
      expect(selection.outbound).toBe('real-flight-1')
      expect(selection.return).toBe('real-flight-2')
      expect(selection.outboundFlight.totalPrice + selection.returnFlight.totalPrice).toBe(57000)
    })
  })
  it('показывает пустой ответ API', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('[]', { status: 200 }))
    renderPage()
    expect(await screen.findByText('Рейсы не найдены')).toBeInTheDocument()
  })
  it('восстанавливает выбор и обновляет цену после повторного запроса', async () => {
    const request = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify([dto]), { status: 200 }))
    const view = renderPage()
    fireEvent.click(await screen.findByRole('article', { name: 'Рейс Аэрофлот' }))
    await waitFor(() =>
      expect(JSON.parse(sessionStorage.getItem('selected-flights')!).outbound).toBe(
        'real-flight-1',
      ),
    )
    view.unmount()
    request.mockResolvedValue(
      new Response(JSON.stringify([{ ...dto, totalPrice: '30000.00' }]), { status: 200 }),
    )
    renderPage()
    await waitFor(() =>
      expect(
        JSON.parse(sessionStorage.getItem('selected-flights')!).outboundFlight.totalPrice,
      ).toBe(30000),
    )
  })
  it('применяет фильтр цены к результатам сервера', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify([dto]), { status: 200 }),
    )
    renderPage()
    await screen.findByRole('article', { name: 'Рейс Аэрофлот' })
    fireEvent.click(screen.getByRole('button', { name: /Фильтры и сортировка/ }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Цена до' }), {
      target: { value: '9000' },
    })
    expect(screen.queryByRole('article', { name: 'Рейс Аэрофлот' })).not.toBeInTheDocument()
    expect(screen.getByText('Рейсы не найдены')).toBeInTheDocument()
  })
})
