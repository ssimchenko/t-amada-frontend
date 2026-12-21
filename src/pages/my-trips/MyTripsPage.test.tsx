import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import type { OrderDto } from '@/entities/order'
import {
  mapOrderStatusToDisplay,
  readStoredBookings,
  saveStoredBooking,
  type StoredBooking,
} from '@/pages/booking-progress/bookingData'
import MyTripsPage from './MyTripsPage'
import { clearDraft, readDraft, restoreDraft, saveDraft } from './tripDraft'

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    children,
    to,
    search,
    onClick,
  }: {
    children: ReactNode
    to: string
    search?: { orderId?: string }
    onClick?: () => void
  }) => (
    <a href={search?.orderId ? `${to}?orderId=${search.orderId}` : to} onClick={onClick}>
      {children}
    </a>
  ),
}))

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <MyTripsPage />
    </QueryClientProvider>,
  )
}

const makeOrder = (id: string, status: OrderDto['status']): OrderDto => ({
  id,
  status,
  createdAt: '2026-12-01T10:00:00Z',
  updatedAt: '2026-12-01T10:00:00Z',
  basePrice: 25000,
  serviceFee: 167.5,
  totalPrice: 25167.5,
  bookingSteps: [
    {
      id: `${id}-f`,
      type: 'FLIGHT',
      resourceId: 'rf',
      status: 'CONFIRMED',
      externalId: 'e1',
      price: 25000,
    },
    {
      id: `${id}-h`,
      type: 'HOTEL',
      resourceId: 'rh',
      status: status === 'CANCELLED' ? 'FAILED' : 'CONFIRMED',
      externalId: null,
      price: 0,
    },
  ],
})

const booking = (
  startedAt: number,
  orderId: string,
  status: OrderDto['status'],
): StoredBooking => ({
  orderId,
  startedAt,
  order: makeOrder(orderId, status),
  trip: {
    origin: 'Москва',
    destination: 'Сочи',
    departureDate: '2026-12-01',
    returnDate: null,
    passengers: 2,
  },
})

describe('Мои поездки', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
    sessionStorage.clear()
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({ content: [], totalElements: 0, totalPages: 0, number: 0, size: 20 }),
        { status: 200 },
      ),
    )
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('показывает состояние загрузки, а затем пустое состояние', async () => {
    let resolveList!: (res: Response) => void
    vi.spyOn(globalThis, 'fetch').mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          resolveList = resolve
        }),
    )

    renderPage()
    expect(screen.getByText('Загружаем ваши поездки…')).toBeInTheDocument()

    resolveList(
      new Response(
        JSON.stringify({ content: [], totalElements: 0, totalPages: 0, number: 0, size: 20 }),
        { status: 200 },
      ),
    )

    expect(await screen.findByText('Здесь пока нет поездок')).toBeInTheDocument()
  })

  it('показывает ошибку загрузки и позволяет повторить запрос', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            content: [makeOrder('0199f000-0000-7000-8000-000000000555', 'COMPLETED')],
            totalElements: 1,
            totalPages: 1,
            number: 0,
            size: 20,
          }),
          { status: 200 },
        ),
      )

    renderPage()

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Не удалось загрузить поездки')

    fireEvent.click(within(alert).getByRole('button', { name: 'Повторить' }))

    expect(await screen.findByText('Забронирована')).toBeInTheDocument()
  })

  it('сохраняет разные поездки, определяет статусы и открывает заказ по orderId', () => {
    const now = Date.now()
    const pending = booking(now, 'order-pending-1', 'PROCESSING')
    const success = booking(now - 20000, 'order-success-1', 'COMPLETED')
    const cancelled = booking(now - 40000, 'order-cancel-1', 'CANCELLED')
    for (const item of [pending, success, cancelled]) saveStoredBooking(item)

    expect(readStoredBookings()).toHaveLength(3)
    expect(mapOrderStatusToDisplay('PROCESSING')).toBe('pending')
    expect(mapOrderStatusToDisplay('COMPLETED')).toBe('success')
    expect(mapOrderStatusToDisplay('CANCELLED')).toBe('cancelled')

    renderPage()

    expect(screen.getByText('Бронируем')).toBeInTheDocument()
    expect(screen.getByText('Забронирована')).toBeInTheDocument()
    expect(screen.getByText('Отменена')).toBeInTheDocument()

    const card = screen.getByText('Отменена').closest('article')!
    const link = within(card).getByRole('link', { name: 'Открыть' })
    expect(link).toHaveAttribute('href', '/booking/cancelled?orderId=order-cancel-1')
    fireEvent.click(link)
    expect(JSON.parse(sessionStorage.getItem('active-order')!).orderId).toBe('order-cancel-1')
  })

  it('подгружает заказы из GET /api/v1/orders и объединяет с локальной историей', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          content: [
            makeOrder('0199f000-0000-7000-8000-000000000999', 'AWAITING_USER_CONFIRMATION'),
          ],
          totalElements: 1,
          totalPages: 1,
          number: 0,
          size: 20,
        }),
        { status: 200 },
      ),
    )

    renderPage()

    await waitFor(() => {
      expect(screen.getByText('Требуется подтверждение')).toBeInTheDocument()
    })
  })

  it('сохраняет планируемую поездку и возвращает выбор на нужный этап', () => {
    sessionStorage.setItem(
      'trip-search',
      JSON.stringify({ origin: 'Москва', destination: 'Сочи', departureDate: '2026-12-01' }),
    )
    sessionStorage.setItem('selected-flights', JSON.stringify({ outbound: 'flight-1' }))
    sessionStorage.setItem('passenger-details', 'личные данные')
    saveDraft('/hotels')
    sessionStorage.removeItem('selected-flights')
    const draft = readDraft()!
    expect(JSON.stringify(draft)).not.toContain('личные данные')
    renderPage()
    expect(screen.getByText('Планируется')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Продолжить оформление' })).toHaveAttribute(
      'href',
      '/hotels',
    )
    restoreDraft(draft)
    expect(sessionStorage.getItem('selected-flights')).toContain('flight-1')
    clearDraft()
    expect(readDraft()).toBeNull()
  })
})
