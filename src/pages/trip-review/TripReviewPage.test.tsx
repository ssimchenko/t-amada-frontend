import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import TripReviewPage from './TripReviewPage'

const navigate = vi.hoisted(() => vi.fn())
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => navigate,
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}))

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <TripReviewPage />
    </QueryClientProvider>,
  )
}

function seedPassengerDetails() {
  sessionStorage.setItem(
    'passenger-details',
    JSON.stringify({
      passengers: [
        {
          category: 'взрослый',
          surname: 'Иванов',
          name: 'Иван',
          birthDate: '12.01.1990',
          citizenship: 'Россия',
          document: 'Паспорт РФ',
          documentNumber: '4510 123456',
        },
        {
          category: 'взрослый',
          surname: 'Петрова',
          name: 'Мария',
          birthDate: '20.03.1992',
          citizenship: 'Россия',
          document: 'Паспорт РФ',
          documentNumber: '4510 654321',
        },
      ],
      buyer: { phone: '+7 900 123-45-67', email: 'ivan@example.ru' },
    }),
  )
}

describe('Проверка поездки', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    navigate.mockClear()
    sessionStorage.clear()
    localStorage.clear()
    sessionStorage.setItem(
      'trip-search',
      JSON.stringify({
        departureDate: '2026-12-01',
        returnDate: '2026-12-03',
        isOneWay: false,
        passengers: { adults: 2, children: 0, infants: 0 },
      }),
    )
    sessionStorage.setItem(
      'selected-flights',
      JSON.stringify({ outbound: 'aeroflot-1', return: null }),
    )
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('показывает выбранные услуги и рассчитывает сбор HALF_UP до 2 знаков', () => {
    renderPage()
    expect(screen.getByRole('heading', { name: 'Авиабилеты' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Отель' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Страховка' })).not.toBeInTheDocument()
    expect(screen.getByText('Сервисный сбор')).toBeInTheDocument()
    expect(screen.getByText('166,70 ₽')).toBeInTheDocument()
    expect(screen.getAllByText('25 046,70 ₽').length).toBeGreaterThan(0)
  })

  it('проверяет заполнение пассажиров перед отправкой и показывает ошибку с переходом', () => {
    renderPage()
    fireEvent.click(screen.getAllByRole('button', { name: 'Продолжить' })[0])
    const alert = screen.getByRole('alert')
    expect(within(alert).getByText(/Заполните данные пассажиров/)).toBeInTheDocument()
    expect(
      within(alert).getByRole('link', { name: 'Заполнить данные пассажиров' }),
    ).toHaveAttribute('href', '/passengers')
    expect(navigate).not.toHaveBeenCalled()
  })

  it('создаёт заказ в оркестраторе, запускает бронирование и переходит на экран процесса', async () => {
    sessionStorage.setItem(
      'selected-room',
      JSON.stringify({
        hotelId: 'sea-galaxy',
        rooms: [{ roomId: 'standard-double', quantity: 2 }],
      }),
    )
    sessionStorage.setItem('selected-insurance', 'basic')
    seedPassengerDetails()

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: '0199f000-0000-7000-8000-000000000111',
            status: 'NEW',
            createdAt: '2026-12-01T10:00:00Z',
            updatedAt: '2026-12-01T10:00:00Z',
            basePrice: 73330,
            serviceFee: 491.31,
            totalPrice: 73821.31,
            bookingSteps: [],
          }),
          { status: 201 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: '0199f000-0000-7000-8000-000000000111',
            status: 'PROCESSING',
            createdAt: '2026-12-01T10:00:00Z',
            updatedAt: '2026-12-01T10:00:01Z',
            basePrice: 73330,
            serviceFee: 491.31,
            totalPrice: 73821.31,
            bookingSteps: [],
          }),
          { status: 202 },
        ),
      )

    renderPage()
    const hotel = screen.getByRole('heading', { name: 'Отель' }).closest('article')!
    expect(within(hotel).getByText(/Стандарт двухместный · 2 шт/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Страховка' })).toBeInTheDocument()
    expect(screen.getByText(/Иванов Иван/)).toBeInTheDocument()

    fireEvent.click(screen.getAllByRole('button', { name: 'Продолжить' })[0])

    await waitFor(() => {
      expect(navigate).toHaveBeenCalledWith({
        to: '/booking',
        search: { orderId: '0199f000-0000-7000-8000-000000000111' },
      })
    })

    expect(fetchSpy).toHaveBeenCalledTimes(2)
    expect(fetchSpy.mock.calls[0][0]).toBe('/api/v1/orders')
    expect(fetchSpy.mock.calls[1][0]).toBe(
      '/api/v1/orders/0199f000-0000-7000-8000-000000000111/start-async',
    )
    const active = JSON.parse(sessionStorage.getItem('active-order') || 'null')
    expect(active.orderId).toBe('0199f000-0000-7000-8000-000000000111')
  })

  it('показывает ошибки валидации бэкенда при 400 от оркестратора', async () => {
    seedPassengerDetails()
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          status: 400,
          message: 'Request validation failed',
          validationErrors: {
            'bookings[0].resourceId': 'must be a valid UUID',
          },
        }),
        { status: 400 },
      ),
    )

    renderPage()
    fireEvent.click(screen.getAllByRole('button', { name: 'Продолжить' })[0])

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument()
    })
    expect(screen.queryByText(/must be a valid UUID/)).not.toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Проверьте выбранный рейс.')
    expect(screen.getByRole('alert').querySelector('a')).toHaveAttribute('href', '/flights')
    expect(navigate).not.toHaveBeenCalled()
  })

  it('показывает выбранный трансфер в оба конца и пересчитывает стоимость', () => {
    sessionStorage.setItem(
      'selected-room',
      JSON.stringify({
        hotelId: 'sea-galaxy',
        rooms: [{ roomId: 'standard-double', quantity: 1 }],
      }),
    )
    sessionStorage.setItem(
      'selected-transfer',
      JSON.stringify({
        optionId: 'standard',
        hotelId: 'sea-galaxy',
        roundTrip: true,
        flightKey: JSON.stringify(['aeroflot-1', null, '2026-12-01', '2026-12-03']),
      }),
    )
    sessionStorage.setItem(
      'transfer-schedule',
      JSON.stringify({
        hotelId: 'sea-galaxy',
        outboundFlight: 'aeroflot-1',
        departureDate: '2026-12-01',
        flightReturnDate: '2026-12-03',
        outboundDate: '2026-12-01',
        outboundTime: '17:00',
        returnDate: '2026-12-03',
        returnTime: '10:30',
      }),
    )
    const view = renderPage()
    const transfer = screen.getByRole('heading', { name: 'Трансфер' }).closest('article')!
    expect(within(transfer).getByText(/17:00/)).toBeInTheDocument()
    expect(within(transfer).getByText(/10:30/)).toBeInTheDocument()
    expect(screen.getAllByText('2 400 ₽').length).toBeGreaterThan(0)
    view.unmount()
    sessionStorage.setItem(
      'selected-transfer',
      JSON.stringify({
        optionId: 'standard',
        hotelId: 'sea-galaxy',
        roundTrip: false,
        flightKey: JSON.stringify(['aeroflot-1', null, '2026-12-01', '2026-12-03']),
      }),
    )
    renderPage()
    expect(
      within(screen.getByRole('heading', { name: 'Трансфер' }).closest('article')!).queryByText(
        /10:30/,
      ),
    ).not.toBeInTheDocument()
  })

  it('не показывает итоговую сумму при отсутствии дат проживания', () => {
    sessionStorage.setItem(
      'trip-search',
      JSON.stringify({
        departureDate: '2026-12-01',
        isOneWay: true,
        passengers: { adults: 2, children: 0, infants: 0 },
      }),
    )
    sessionStorage.setItem(
      'selected-room',
      JSON.stringify({
        hotelId: 'sea-galaxy',
        rooms: [{ roomId: 'standard-double', quantity: 1 }],
      }),
    )
    renderPage()
    expect(screen.getAllByText('Укажите даты').length).toBeGreaterThan(0)
  })

  it('ведёт к изменению услуг и перечитывает данные после возвращения', () => {
    sessionStorage.setItem(
      'selected-room',
      JSON.stringify({
        hotelId: 'sea-galaxy',
        rooms: [{ roomId: 'standard-double', quantity: 1 }],
      }),
    )
    sessionStorage.setItem('selected-insurance', 'basic')
    const view = renderPage()
    const hotel = screen.getByRole('heading', { name: 'Отель' }).closest('article')!
    expect(within(hotel).getByRole('link', { name: 'Изменить' })).toHaveAttribute('href', '/hotels')
    expect(
      within(screen.getByRole('heading', { name: 'Авиабилеты' }).closest('article')!).getByRole(
        'link',
        { name: 'Изменить' },
      ),
    ).toHaveAttribute('href', '/flights')
    view.unmount()
    sessionStorage.removeItem('selected-room')
    sessionStorage.removeItem('selected-insurance')
    renderPage()
    expect(screen.queryByRole('heading', { name: 'Отель' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Страховка' })).not.toBeInTheDocument()
    expect(screen.getAllByText('25 046,70 ₽').length).toBeGreaterThan(0)
  })
})
