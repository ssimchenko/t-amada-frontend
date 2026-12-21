import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import type { OrderDto } from '@/entities/order'
import BookingSuccessPage from './BookingSuccessPage'
import { outboundFlights } from '@/pages/flight-selection/mockFlights'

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
      <BookingSuccessPage />
    </QueryClientProvider>,
  )
}

function makeOrder(overrides: Partial<OrderDto> = {}): OrderDto {
  return {
    id: '0199f000-0000-7000-8000-000000000222',
    status: 'COMPLETED',
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:10Z',
    basePrice: 4000,
    serviceFee: 26.8,
    totalPrice: 4026.8,
    bookingSteps: [
      {
        id: 's1',
        type: 'FLIGHT',
        resourceId: 'rf',
        status: 'CONFIRMED',
        externalId: 'ext-f',
        price: 2000,
      },
      {
        id: 's2',
        type: 'INSURANCE',
        resourceId: 'ri',
        status: 'CONFIRMED',
        externalId: 'ext-i',
        price: 2000,
      },
    ],
    ...overrides,
  }
}

describe('Успешное бронирование', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    navigate.mockClear()
    sessionStorage.clear()
    localStorage.clear()
    window.history.replaceState({}, '', '/booking/success')
    HTMLDialogElement.prototype.showModal = function () {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function () {
      this.removeAttribute('open')
      this.dispatchEvent(new Event('close'))
    }
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('не показывает полный успех при отказе авиакомпании', async () => {
    const order = makeOrder()
    order.bookingSteps[0].status = 'FAILED'
    order.bookingSteps[0].userMessage = 'На рейсе не осталось мест.'
    window.history.replaceState({}, '', '/booking/success?orderId=' + order.id)
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) =>
      Response.json(String(input).endsWith('/history') ? [] : order),
    )
    renderPage()
    expect(await screen.findByText('Поездка забронирована частично')).toBeInTheDocument()
    expect(screen.getByRole('article', { name: 'Авиабилет' })).toHaveTextContent(
      'На рейсе не осталось мест.',
    )
    expect(screen.getByRole('article', { name: 'Страховка' })).toHaveTextContent('Готово')
    expect(screen.queryByText('Все услуги готовы')).toBeNull()
  })

  it('показывает только выбранные услуги и итог после завершения', async () => {
    window.history.replaceState(
      {},
      '',
      '/booking/success?orderId=0199f000-0000-7000-8000-000000000222',
    )
    sessionStorage.setItem(
      'active-order',
      JSON.stringify({
        orderId: '0199f000-0000-7000-8000-000000000222',
        startedAt: Date.now(),
        trip: {
          origin: 'Москва',
          destination: 'Сочи',
          departureDate: '2026-12-01',
          returnDate: '2026-12-03',
          passengers: 2,
        },
      }),
    )

    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      if (String(input).endsWith('/history')) {
        return Promise.resolve(
          new Response(
            JSON.stringify([
              {
                id: 'h1',
                operationType: 'ORDER_COMPLETED',
                status: 'COMPLETED',
                userMessage: 'Все услуги подтверждены',
                createdAt: '2026-12-01T10:00:10Z',
              },
            ]),
            { status: 200 },
          ),
        )
      }
      return Promise.resolve(new Response(JSON.stringify(makeOrder()), { status: 200 }))
    })

    renderPage()

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Поездка забронирована' })).toBeInTheDocument()
    })
    expect(screen.getByText('Авиабилет')).toBeInTheDocument()
    expect(screen.getByText(/4 026,80 ₽/)).toBeInTheDocument()
    expect(screen.getAllByText(/2 человека/).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Готово')).toHaveLength(2)
    expect(screen.getByText('Все услуги подтверждены')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'На главную' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'Открыть поездку' })).toHaveAttribute('href', '/trips')
  })

  it('показывает состав пассажиров, рейс с пересадкой и выбранные услуги из заказа', async () => {
    window.history.replaceState(
      {},
      '',
      '/booking/success?orderId=0199f000-0000-7000-8000-000000000222',
    )
    sessionStorage.setItem(
      'active-order',
      JSON.stringify({
        orderId: '0199f000-0000-7000-8000-000000000222',
        startedAt: Date.now(),
        trip: {
          origin: 'Москва',
          destination: 'Сочи',
          departureDate: '2026-12-01',
          returnDate: null,
          passengers: 4,
          passengerCounts: { adults: 2, children: 1, infants: 1 },
          outbound: {
            ...outboundFlights[0],
            stops: [{ city: 'Казань', airport: 'KZN', duration: '2 ч' }],
          },
          hotelName: 'Sea Galaxy',
          insuranceName: 'Базовая защита',
          transferName: 'Стандарт',
          transferRoundTrip: false,
        },
      }),
    )

    const fullOrder = makeOrder({
      bookingSteps: [
        {
          id: 's1',
          type: 'FLIGHT',
          resourceId: 'rf',
          status: 'CONFIRMED',
          externalId: 'ext-f',
          price: 2000,
        },
        {
          id: 's2',
          type: 'HOTEL',
          resourceId: 'rh',
          status: 'CONFIRMED',
          externalId: 'ext-h',
          price: 2000,
        },
        {
          id: 's3',
          type: 'INSURANCE',
          resourceId: 'ri',
          status: 'CONFIRMED',
          externalId: 'ext-i',
          price: 500,
        },
        {
          id: 's4',
          type: 'TRANSFER',
          resourceId: 'rt',
          status: 'CONFIRMED',
          externalId: 'ext-t',
          price: 500,
        },
      ],
    })

    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      if (String(input).endsWith('/history')) {
        return Promise.resolve(new Response(JSON.stringify([]), { status: 200 }))
      }
      return Promise.resolve(new Response(JSON.stringify(fullOrder), { status: 200 }))
    })

    renderPage()

    await waitFor(() => {
      expect(screen.getAllByText(/2 взрослых, 1 ребёнок/).length).toBeGreaterThan(0)
    })

    fireEvent.click(screen.getByRole('button', { name: 'Подробнее: Авиабилет' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('Вылет · 1 декабря')).toBeInTheDocument()
    expect(within(dialog).getByText('10:20 · SVO')).toBeInTheDocument()
    expect(within(dialog).getByText('Прилёт · 1 декабря')).toBeInTheDocument()
    expect(within(dialog).getByText('14:05 · AER')).toBeInTheDocument()
    expect(within(dialog).getByText(/Казань · KZN · 2 ч/)).toBeInTheDocument()
    fireEvent.click(within(dialog).getAllByRole('button', { name: 'Закрыть' })[0])
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Подробнее: Отель' }))
    expect(within(screen.getByRole('dialog')).getByText('Sea Galaxy')).toBeInTheDocument()
    fireEvent.click(
      within(screen.getByRole('dialog')).getAllByRole('button', { name: 'Закрыть' })[0],
    )
    expect(screen.getByText(/Базовая защита/)).toBeInTheDocument()
    expect(screen.getByText(/Стандарт · в отель/)).toBeInTheDocument()
  })

  it('не показывает успешный результат до окончания', async () => {
    window.history.replaceState(
      {},
      '',
      '/booking/success?orderId=0199f000-0000-7000-8000-000000000222',
    )
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      if (String(input).endsWith('/history')) {
        return Promise.resolve(new Response(JSON.stringify([]), { status: 200 }))
      }
      return Promise.resolve(
        new Response(JSON.stringify(makeOrder({ status: 'PROCESSING' })), { status: 200 }),
      )
    })

    renderPage()

    await waitFor(() => {
      expect(screen.getByText('Бронирование ещё не завершено')).toBeInTheDocument()
    })
  })

  it('показывает сообщение при отсутствии заказа', () => {
    renderPage()
    expect(screen.getByText('Заказ не найден')).toBeInTheDocument()
  })
})
