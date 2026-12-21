import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ComponentProps, ReactNode } from 'react'
import HotelSelectionPage from './HotelSelectionPage'

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }))
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => navigate,
  Link: ({
    children,
    onClick,
  }: {
    children: ReactNode
    onClick?: ComponentProps<'a'>['onClick']
  }) => (
    <a href="/hotels" onClick={onClick}>
      {children}
    </a>
  ),
}))

describe('Даты проживания', () => {
  beforeEach(() => {
    sessionStorage.clear()
    navigate.mockClear()
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify([
          {
            id: 'api-hotel',
            name: 'Sea Galaxy',
            city: 'Сочи',
            stars: 4,
            tags: [],
            hasBreakfast: false,
            availableRooms: 1,
            pricePerNight: '8500.00',
          },
        ]),
        { status: 200 },
      ),
    )
  })
  afterEach(() => vi.restoreAllMocks())
  it('просит выбрать даты перед переходом к номерам при билете в одну сторону', async () => {
    sessionStorage.setItem(
      'trip-search',
      JSON.stringify({
        destination: 'Сочи',
        isOneWay: true,
        passengers: { adults: 1, children: 0, infants: 0 },
      }),
    )
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <HotelSelectionPage />
      </QueryClientProvider>,
    )
    fireEvent.click(await screen.findByRole('article', { name: /Sea Galaxy/ }))
    const dialog = screen.getByRole('dialog')
    fireEvent.click(within(dialog).getByRole('link', { name: 'Выбрать номер' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Выберите начало и окончание периода')
  })
  it('пропускает отель, удаляет выбранный номер и сохраняет перелёт', () => {
    sessionStorage.setItem(
      'trip-search',
      JSON.stringify({
        destination: 'Сочи',
        isOneWay: true,
        passengers: { adults: 1, children: 0, infants: 0 },
      }),
    )
    sessionStorage.setItem(
      'selected-room',
      JSON.stringify({ hotelId: 'sea-galaxy', roomId: 'standard-single' }),
    )
    sessionStorage.setItem(
      'selected-flights',
      JSON.stringify({ outbound: 'aeroflot-1', return: null }),
    )
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <HotelSelectionPage />
      </QueryClientProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Пропустить этап' }))
    expect(sessionStorage.getItem('selected-room')).toBeNull()
    expect(sessionStorage.getItem('selected-flights')).toContain('aeroflot-1')
    expect(navigate).toHaveBeenCalledWith({ to: '/insurance' })
  })
  it('сбрасывает выбранный номер при изменении дат проживания', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-02T09:00:00Z'))
    sessionStorage.setItem(
      'trip-search',
      JSON.stringify({
        destination: 'Сочи',
        isOneWay: true,
        passengers: { adults: 1, children: 0, infants: 0 },
      }),
    )
    sessionStorage.setItem(
      'hotel-period',
      JSON.stringify({ start: '2026-12-03', end: '2026-12-05' }),
    )
    sessionStorage.setItem(
      'selected-room',
      JSON.stringify({ hotelId: 'sea-galaxy', roomId: 'standard-single' }),
    )
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <HotelSelectionPage />
      </QueryClientProvider>,
    )
    const calendar = screen.getByRole('group', { name: 'Выбор даты' })
    fireEvent.click(within(calendar).getByRole('button', { name: '4 декабря 2026' }))
    expect(sessionStorage.getItem('selected-room')).toBeNull()
    vi.useRealTimers()
  })
})
