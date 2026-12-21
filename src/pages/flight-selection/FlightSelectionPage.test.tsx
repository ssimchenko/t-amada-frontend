import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import FlightSelectionPage from './FlightSelectionPage'
import TripSearchForm from '@/features/trip-search/TripSearchForm'
import { outboundFlights, returnFlights } from './mockFlights'
import type { Flight } from './types'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}))

function fixtureFlight(flight: Flight, passengers: { adults: number; children: number }) {
  const timestamp = (time: string) => `2026-12-03T${time}:00Z`
  return {
    id: flight.id,
    flightNumber: flight.code,
    airlineCode: flight.code,
    airlineName: flight.airline,
    departureCity: flight.departure.city,
    arrivalCity: flight.arrival.city,
    departureAirport: flight.departure.airport,
    arrivalAirport: flight.arrival.airport,
    departureTime: timestamp(flight.departure.time),
    arrivalTime: timestamp(flight.arrival.time),
    durationMinutes: 225,
    departureUtcOffsetMinutes: 0,
    arrivalUtcOffsetMinutes: 0,
    arrivalDayOffset: flight.arrivalDayOffset ?? 0,
    stopsCount: flight.stops.length,
    stops: flight.stops.map((stop) => ({
      airport: stop.airport,
      city: stop.city,
      waitMinutes: stop.waitMinutes ?? 60,
      utcOffsetMinutes: stop.utcOffsetMinutes ?? 0,
    })),
    segmentMinutes: flight.segmentMinutes,
    hasBaggage: flight.baggage !== 'без багажа',
    baggageWeightKg: Number.parseInt(flight.baggage) || null,
    flightClass: flight.travelClass.toUpperCase(),
    availableSeats: 100,
    price: String(flight.price),
    totalPrice: String(flight.price * (passengers.adults + 0.7 * passengers.children)),
  }
}
async function renderFlightPage() {
  if (!sessionStorage.getItem('trip-search'))
    sessionStorage.setItem(
      'trip-search',
      JSON.stringify({
        origin: 'Москва',
        destination: 'Сочи',
        departureDate: '2026-10-12',
        returnDate: '2026-10-18',
        isOneWay: false,
        passengers: { adults: 1, children: 0, infants: 0, travelClass: 'economy' },
      }),
    )
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const params = new URL(String(input), 'http://localhost').searchParams
    const inbound = params.get('origin') === 'Сочи'
    const adults = Number(params.get('adultsCount') ?? 1)
    const children = Number(params.get('childrenCount') ?? 0)
    const items = (inbound ? returnFlights : outboundFlights).filter(
      (flight) => flight.travelClass.toUpperCase() === params.get('flightClass'),
    )
    return new Response(
      JSON.stringify(items.map((item) => fixtureFlight(item, { adults, children }))),
      { status: 200 },
    )
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const view = render(
    <QueryClientProvider client={client}>
      <FlightSelectionPage />
    </QueryClientProvider>,
  )
  await waitFor(() => expect(screen.queryByLabelText('Загрузка рейсов')).not.toBeInTheDocument())
  return view
}

describe('FlightSelectionPage', () => {
  beforeEach(() => {
    sessionStorage.clear()
    localStorage.clear()
  })
  afterEach(() => vi.restoreAllMocks())
  it('показывает стоимость выбранного рейса в раскрытом составе поездки', async () => {
    await renderFlightPage()
    fireEvent.click(screen.getByRole('article', { name: 'Рейс Аэрофлот' }))
    const details = screen.getByText('Состав поездки').closest('details')!
    fireEvent.click(within(details).getByText('Состав поездки'))
    expect(await within(details).findByText(/Туда: 12 440 ₽/)).toBeInTheDocument()
  })
  it('показывает цену за билет и рассчитывает итог для взрослых и детей без оплаты младенцев', async () => {
    sessionStorage.setItem(
      'trip-search',
      JSON.stringify({
        origin: 'Москва',
        destination: 'Сочи',
        departureDate: '2026-12-01',
        returnDate: null,
        isOneWay: true,
        passengers: { adults: 3, children: 2, infants: 1, travelClass: 'economy' },
      }),
    )
    await renderFlightPage()
    const flight = screen.getByRole('article', { name: 'Рейс Аэрофлот' })
    expect(within(flight).getByText('12 440 ₽')).toBeInTheDocument()
    expect(within(flight).getByText('за билет')).toBeInTheDocument()
    fireEvent.click(flight)
    expect(screen.getAllByText('54 736 ₽')).toHaveLength(3)
    fireEvent.click(screen.getByRole('button', { name: /Фильтры и сортировка/ }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Цена до' }), {
      target: { value: '12000' },
    })
    expect(screen.queryByRole('article', { name: 'Рейс Аэрофлот' })).not.toBeInTheDocument()
  })
  it('показывает рейсы выбранного класса в обоих направлениях', async () => {
    sessionStorage.setItem(
      'trip-search',
      JSON.stringify({
        origin: 'Москва',
        destination: 'Сочи',
        departureDate: '2026-12-01',
        returnDate: '2026-12-07',
        isOneWay: false,
        passengers: { adults: 2, children: 0, infants: 0, travelClass: 'business' },
      }),
    )
    sessionStorage.setItem(
      'selected-flights',
      JSON.stringify({ outbound: 'aeroflot-1', return: 'return-aeroflot-1' }),
    )
    await renderFlightPage()
    expect(screen.getByRole('heading', { name: '1 рейс' })).toBeInTheDocument()
    expect(screen.getByRole('article', { name: 'Рейс S7 Airlines' })).toBeInTheDocument()
    expect(screen.queryByRole('article', { name: 'Рейс Аэрофлот' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Продолжить' })).toBeDisabled()
    expect(screen.getAllByText('0 ₽')).toHaveLength(2)
    fireEvent.click(screen.getByRole('article', { name: 'Рейс S7 Airlines' }))
    fireEvent.click(screen.getByRole('button', { name: 'Продолжить' }))
    expect(screen.getByRole('heading', { name: 'Выберите рейс обратно' })).toBeInTheDocument()
    expect(screen.getByRole('article', { name: 'Рейс S7 Airlines' })).toBeInTheDocument()
    expect(screen.queryByRole('article', { name: 'Рейс Аэрофлот' })).not.toBeInTheDocument()
  })
  it('передаёт параметры поездки в одну сторону на страницу рейсов', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify([
          { name: 'Москва', country: 'Россия' },
          { name: 'Екатеринбург', country: 'Россия' },
          { name: 'Сочи', country: 'Россия' },
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const { unmount } = render(
      <QueryClientProvider client={client}>
        <TripSearchForm
          onSearch={(search) => sessionStorage.setItem('trip-search', JSON.stringify(search))}
        />
      </QueryClientProvider>,
    )
    const destinationInput = screen.getByRole('combobox', { name: 'Куда' })
    fireEvent.focus(destinationInput)
    const option = await screen.findByRole('option', { name: /Сочи/ })
    fireEvent.mouseDown(option.querySelector('button')!)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Билет в одну сторону' }))
    fireEvent.click(screen.getByRole('button', { name: /Когда/ }))
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Выбор даты' })).getByRole('button', {
        current: 'date',
      }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Найти билеты' }))
    await vi.waitFor(() => {
      expect(sessionStorage.getItem('trip-search')).not.toBeNull()
    })
    unmount()
    fetchSpy.mockRestore()
    await renderFlightPage()
    expect(screen.getByText(/Москва → Сочи ·/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('article', { name: 'Рейс Аэрофлот' }))
    fireEvent.click(screen.getByRole('button', { name: 'Продолжить' }))
    expect(screen.getByRole('status')).toHaveTextContent('Рейсы выбраны')
  })
  it('отображает заголовок страницы', async () => {
    await renderFlightPage()

    expect(
      screen.getByRole('heading', {
        name: 'Выберите рейс туда',
      }),
    ).toBeInTheDocument()
  })

  it('отображает параметры поездки', async () => {
    await renderFlightPage()

    expect(
      screen.getByText('Москва → Сочи · 12 октября · 1 пассажиров · эконом'),
    ).toBeInTheDocument()
  })
  it('отображает доступные рейсы', async () => {
    await renderFlightPage()

    expect(screen.getByText('7 рейсов')).toBeInTheDocument()
    expect(screen.getAllByRole('article')).toHaveLength(3)

    expect(screen.getByText('Аэрофлот')).toBeInTheDocument()
    expect(screen.getByText('Победа')).toBeInTheDocument()
    expect(screen.getByText('Россия + Аэрофлот')).toBeInTheDocument()
  })

  it('отображает итоговую стоимость поездки', async () => {
    await renderFlightPage()

    expect(
      screen.getByRole('heading', {
        name: 'Ваша поездка',
      }),
    ).toBeInTheDocument()

    expect(screen.getByText('Итого')).toBeInTheDocument()
    expect(screen.getAllByText('0 ₽')).toHaveLength(2)
  })

  it('обновляет итог при выборе другого рейса', async () => {
    await renderFlightPage()

    const pobedaCard = screen.getByRole('article', { name: 'Рейс Победа' })

    fireEvent.click(within(pobedaCard).getByRole('button', { name: 'Выбрать' }))

    expect(screen.getAllByText('9 840 ₽').length).toBeGreaterThanOrEqual(2)
  })

  it('выбирает рейс из списка', async () => {
    await renderFlightPage()

    const pobedaCard = screen.getByRole('article', { name: 'Рейс Победа' })

    fireEvent.click(within(pobedaCard).getByRole('button', { name: 'Выбрать' }))

    expect(within(pobedaCard).getByRole('button', { name: 'Выбрано' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('показывает обратные рейсы после продолжения', async () => {
    await renderFlightPage()

    fireEvent.click(screen.getByRole('article', { name: 'Рейс Аэрофлот' }))
    fireEvent.click(screen.getByRole('button', { name: 'Продолжить' }))

    expect(
      screen.getByRole('heading', {
        name: 'Выберите рейс обратно',
      }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Сочи → Москва')).toBeInTheDocument()
  })

  it('сохраняет фильтры при закрытии и открытии панели', async () => {
    await renderFlightPage()

    fireEvent.click(screen.getByRole('button', { name: /Фильтры и сортировка/ }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Цена от' }), {
      target: { value: '12000' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Закрыть фильтры' }))
    fireEvent.click(screen.getByRole('button', { name: /Фильтры и сортировка/ }))

    expect(screen.getByRole('textbox', { name: 'Цена от' })).toHaveValue('12 000 ₽')
  })

  it('закрывает фильтры по Escape и возвращает фокус на кнопку', async () => {
    await renderFlightPage()

    const filtersButton = screen.getByRole('button', { name: /Фильтры и сортировка/ })

    filtersButton.focus()
    fireEvent.click(filtersButton)
    expect(screen.getByRole('button', { name: 'Закрыть фильтры' })).toHaveFocus()

    fireEvent.keyDown(screen.getByLabelText('Фильтры и сортировка'), { key: 'Escape' })

    expect(screen.queryByLabelText('Фильтры и сортировка')).not.toBeInTheDocument()
    expect(filtersButton).toHaveFocus()
  })

  it('применяет фильтры и обновляет количество результатов', async () => {
    await renderFlightPage()

    fireEvent.click(screen.getByRole('button', { name: /Фильтры и сортировка/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Прямой' }))
    expect(screen.getByRole('heading', { name: '3 рейса' })).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Фильтры и сортировка' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Закрыть фильтры' }))

    expect(screen.getByRole('heading', { name: '3 рейса' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Фильтры и сортировка')).not.toBeInTheDocument()
  })

  it('сортирует рейсы по цене', async () => {
    await renderFlightPage()

    fireEvent.click(screen.getByRole('button', { name: /Фильтры и сортировка/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Сначала дешевле' }))
    fireEvent.click(screen.getByRole('button', { name: 'Закрыть фильтры' }))

    expect(screen.getAllByRole('article')[0]).toHaveAccessibleName('Рейс Победа')
  })

  it('сбрасывает фильтры и восстанавливает список рейсов', async () => {
    await renderFlightPage()

    fireEvent.click(screen.getByRole('button', { name: /Фильтры и сортировка/ }))
    fireEvent.click(screen.getByRole('button', { name: 'С пересадкой' }))
    fireEvent.click(screen.getByRole('button', { name: 'Закрыть фильтры' }))
    expect(screen.getByRole('heading', { name: '4 рейса' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Фильтры и сортировка/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Сбросить' }))

    expect(screen.getByRole('heading', { name: '7 рейсов' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'С пересадкой' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('показывает пустое состояние, если рейсы не найдены', async () => {
    await renderFlightPage()

    fireEvent.click(screen.getByRole('button', { name: /Фильтры и сортировка/ }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Цена от' }), {
      target: { value: '40000' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Закрыть фильтры' }))

    expect(screen.getByRole('heading', { name: '0 рейсов' })).toBeInTheDocument()
    expect(screen.getByText('Рейсы не найдены')).toBeInTheDocument()
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Продолжить' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Сбросить фильтры' }))
    expect(screen.getByRole('heading', { name: '7 рейсов' })).toBeInTheDocument()
  })

  it('показывает выбранные рейсы туда и обратно в блоке поездки', async () => {
    sessionStorage.setItem(
      'trip-search',
      JSON.stringify({
        origin: 'Москва',
        destination: 'Сочи',
        departureDate: '2026-10-12',
        returnDate: '2026-10-18',
        isOneWay: false,
        passengers: { adults: 2, children: 0, infants: 0, travelClass: 'economy' },
      }),
    )
    await renderFlightPage()
    fireEvent.click(screen.getByRole('article', { name: 'Рейс Победа' }))
    fireEvent.click(screen.getByRole('button', { name: 'Продолжить' }))
    fireEvent.click(screen.getByRole('article', { name: 'Рейс Аэрофлот' }))
    const summary = screen.getByLabelText('Выбранные рейсы')
    expect(within(summary).getByText('12 октября 2026 г.')).toBeInTheDocument()
    expect(within(summary).getByText('18 октября 2026 г.')).toBeInTheDocument()
    expect(within(summary).getByText(/Победа · 12:45 - 16:25/)).toBeInTheDocument()
    expect(within(summary).getByText(/Аэрофлот · 09:15 - 13:05/)).toBeInTheDocument()
    expect(screen.getAllByText('45 260 ₽')).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: 'Продолжить' }))
    expect(screen.getByRole('status')).toHaveTextContent('Рейсы выбраны')
  })

  it('сохраняет выбранный рейс, скрытый фильтрами', async () => {
    await renderFlightPage()

    fireEvent.click(screen.getByRole('article', { name: 'Рейс Аэрофлот' }))

    fireEvent.click(screen.getByRole('button', { name: /Фильтры и сортировка/ }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Цена до' }), {
      target: { value: '10000' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Закрыть фильтры' }))

    expect(screen.getByRole('article', { name: 'Рейс Победа' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Выбрано' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Продолжить' })).toBeDisabled()
    expect(screen.getAllByText('12 440 ₽')).toHaveLength(2)
  })

  it('пропускает обратный рейс и его стоимость для поездки в одну сторону', async () => {
    sessionStorage.setItem(
      'trip-search',
      JSON.stringify({
        origin: 'Москва',
        destination: 'Сочи',
        departureDate: '2026-11-20',
        returnDate: null,
        isOneWay: true,
        passengers: { adults: 2, children: 0, infants: 0, travelClass: 'economy' },
      }),
    )
    await renderFlightPage()
    fireEvent.click(screen.getByRole('article', { name: 'Рейс Аэрофлот' }))
    expect(screen.getAllByText('24 880 ₽')).toHaveLength(3)
    fireEvent.click(screen.getByRole('button', { name: 'Продолжить' }))
    expect(screen.getByRole('heading', { name: 'Выберите рейс туда' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Рейсы выбраны')
    sessionStorage.removeItem('trip-search')
  })

  it('возвращает к выбранному рейсу туда', async () => {
    await renderFlightPage()
    fireEvent.click(screen.getByRole('article', { name: 'Рейс Победа' }))
    fireEvent.click(screen.getByRole('button', { name: 'Продолжить' }))
    fireEvent.click(screen.getByRole('button', { name: 'Назад' }))
    expect(
      within(screen.getByRole('article', { name: 'Рейс Победа' })).getByRole('button', {
        name: 'Выбрано',
      }),
    ).toBeInTheDocument()
  })
})
