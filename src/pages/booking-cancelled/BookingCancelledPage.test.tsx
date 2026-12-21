import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import type { OrderDto } from '@/entities/order'
import BookingCancelledPage from './BookingCancelledPage'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}))

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <BookingCancelledPage />
    </QueryClientProvider>,
  )
}

function makeOrder(overrides: Partial<OrderDto> = {}): OrderDto {
  return {
    id: '0199f000-0000-7000-8000-000000000333',
    status: 'CANCELLED',
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:20Z',
    basePrice: 5500,
    serviceFee: 36.85,
    totalPrice: 5536.85,
    userMessage: 'Отель не подтвердил бронирование',
    bookingSteps: [
      {
        id: 's1',
        type: 'FLIGHT',
        resourceId: 'rf',
        status: 'CANCELLED',
        externalId: 'ext-f',
        price: 2000,
      },
      {
        id: 's2',
        type: 'HOTEL',
        resourceId: 'rh',
        status: 'FAILED',
        externalId: null,
        price: 3000,
      },
      {
        id: 's3',
        type: 'INSURANCE',
        resourceId: 'ri',
        status: 'PENDING',
        externalId: null,
        price: 500,
      },
    ],
    ...overrides,
  }
}

describe('Отмена бронирования', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    sessionStorage.clear()
    localStorage.clear()
    window.history.replaceState({}, '', '/booking/cancelled')
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('показывает причину и статусы услуг при отказе отеля', async () => {
    window.history.replaceState(
      {},
      '',
      '/booking/cancelled?orderId=0199f000-0000-7000-8000-000000000333',
    )
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      if (String(input).endsWith('/history')) {
        return Promise.resolve(new Response(JSON.stringify([]), { status: 200 }))
      }
      return Promise.resolve(new Response(JSON.stringify(makeOrder()), { status: 200 }))
    })

    renderPage()

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Заказ отменён' })).toBeInTheDocument()
    })
    expect(screen.getAllByText('Отель не подтвердил бронирование').length).toBeGreaterThan(0)
    expect(screen.getByText('Отменён')).toBeInTheDocument()
    expect(screen.getByText('Не подтверждён')).toBeInTheDocument()
    expect(screen.getByText('Не оформлена')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Собрать заново' })).toHaveAttribute('href', '/')
  })

  it('различает отказ отеля, подтверждённый билет и неоформленную страховку', async () => {
    const order = makeOrder()
    order.bookingSteps[0].status = 'CONFIRMED'
    order.bookingSteps[1].userMessage = 'На выбранные даты нет свободных номеров.'
    window.history.replaceState({}, '', '/booking/cancelled?orderId=' + order.id)
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) =>
      Response.json(String(input).endsWith('/history') ? [] : order),
    )
    renderPage()
    const hotel = await screen.findByRole('article', { name: 'Отель' })
    expect(screen.getAllByRole('article').map((card) => card.getAttribute('aria-label'))).toEqual([
      'Авиабилет',
      'Отель',
      'Страховка',
    ])
    expect(hotel).toHaveTextContent('На выбранные даты нет свободных номеров.')
    expect(screen.getByRole('article', { name: 'Авиабилет' })).toHaveTextContent('Подтверждён')
    expect(screen.getByRole('article', { name: 'Страховка' })).toHaveTextContent('Не оформлена')
    expect(screen.queryByText('Выбрать другой отель')).not.toBeInTheDocument()
  })

  it('показывает отказ первой услуги без утверждений об оплате', async () => {
    window.history.replaceState(
      {},
      '',
      '/booking/cancelled?orderId=0199f000-0000-7000-8000-000000000333',
    )
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      if (String(input).endsWith('/history')) {
        return Promise.resolve(new Response(JSON.stringify([]), { status: 200 }))
      }
      return Promise.resolve(
        new Response(
          JSON.stringify(
            makeOrder({
              bookingSteps: [
                {
                  id: 's1',
                  type: 'FLIGHT',
                  resourceId: 'rf',
                  status: 'FAILED',
                  externalId: null,
                  price: 2000,
                },
              ],
            }),
          ),
          { status: 200 },
        ),
      )
    })

    renderPage()

    await waitFor(() => {
      expect(screen.getByText('Не подтверждён')).toBeInTheDocument()
    })
    expect(screen.queryByRole('heading', { name: 'Отель' })).not.toBeInTheDocument()
  })

  it('не показывает отмену пока заказ в CANCELLING или PROCESSING', async () => {
    window.history.replaceState(
      {},
      '',
      '/booking/cancelled?orderId=0199f000-0000-7000-8000-000000000333',
    )
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      if (String(input).endsWith('/history')) {
        return Promise.resolve(new Response(JSON.stringify([]), { status: 200 }))
      }
      return Promise.resolve(
        new Response(JSON.stringify(makeOrder({ status: 'CANCELLING' })), { status: 200 }),
      )
    })

    renderPage()

    await waitFor(() => {
      expect(screen.getByText('Бронирование ещё не завершено')).toBeInTheDocument()
    })
  })

  it('показывает сообщение при отсутствии заказа', () => {
    renderPage()
    expect(screen.getByText('Отменённый заказ не найден')).toBeInTheDocument()
  })
})
