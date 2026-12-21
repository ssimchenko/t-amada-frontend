import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import HotelRoomsPage from './HotelRoomsPage'

vi.mock('@tanstack/react-router', () => ({
  useParams: () => ({ hotelId: 'hotel-api' }),
  Link: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))

describe('hotel rooms API', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    sessionStorage.clear()
  })
  it('selects a real room, enforces available quantity, and saves dates and IDs', async () => {
    sessionStorage.setItem(
      'trip-search',
      JSON.stringify({
        destination: 'Сочи',
        departureDate: '2026-12-05',
        returnDate: '2026-12-07',
        isOneWay: false,
        passengers: { adults: 2, children: 1, infants: 1 },
      }),
    )
    sessionStorage.setItem(
      'selected-hotel',
      JSON.stringify({
        id: 'hotel-api',
        name: 'Отель API',
        address: '',
        stars: 4,
        description: '',
        details: '',
        amenities: [],
        price: 8500,
        image: '',
        breakfast: false,
      }),
    )
    const request = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify([
          {
            id: 'room-api',
            hotelId: 'hotel-api',
            name: 'Люкс API',
            category: 'SUITE',
            totalCapacity: 3,
            imageUrl: null,
            capacityAdults: 2,
            capacityChildren: 1,
            hasBreakfast: false,
            hasFreeCancellation: true,
            tags: [],
            availableRooms: 1,
            pricePerNight: '8500.00',
            totalPrice: '17000.00',
          },
        ]),
        { status: 200 },
      ),
    )
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const onContinue = vi.fn()
    render(
      <QueryClientProvider client={client}>
        <HotelRoomsPage onContinue={onContinue} />
      </QueryClientProvider>,
    )
    fireEvent.click(await screen.findByRole('button', { name: 'Выбрать' }))
    expect(screen.getByText('Бесплатная отмена')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Увеличить количество: Люкс API' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Продолжить' })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: 'Продолжить' }))
    await waitFor(() => expect(onContinue).toHaveBeenCalledOnce())
    expect(JSON.parse(sessionStorage.getItem('selected-room')!)).toMatchObject({
      hotelId: 'hotel-api',
      checkIn: '2026-12-05',
      checkOut: '2026-12-07',
      rooms: [{ roomId: 'room-api', quantity: 1 }],
    })
    expect(String(request.mock.calls[0][0])).toContain('hotel-api/rooms')
  })
  it('обновляет цену сохранённого номера после загрузки API', async () => {
    sessionStorage.setItem(
      'trip-search',
      JSON.stringify({
        destination: 'Сочи',
        departureDate: '2026-12-05',
        returnDate: '2026-12-07',
        isOneWay: false,
        passengers: { adults: 2, children: 0, infants: 0 },
      }),
    )
    const hotel = {
      id: 'hotel-api',
      name: 'Отель API',
      address: '',
      stars: 4,
      description: '',
      details: '',
      amenities: [],
      price: 8500,
      image: '',
      breakfast: false,
    }
    const room = {
      id: 'room-api',
      name: 'Люкс API',
      category: 'suite',
      capacity: 3,
      amenities: [],
      price: 8000,
      totalPrice: 16000,
      availableRooms: 1,
    }
    sessionStorage.setItem('selected-hotel', JSON.stringify(hotel))
    sessionStorage.setItem(
      'selected-room',
      JSON.stringify({ hotelId: hotel.id, hotel, rooms: [{ roomId: room.id, quantity: 1, room }] }),
    )
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify([
          {
            id: 'room-api',
            hotelId: 'hotel-api',
            name: 'Люкс API',
            category: 'SUITE',
            totalCapacity: 3,
            imageUrl: null,
            capacityAdults: 2,
            capacityChildren: 1,
            hasBreakfast: false,
            hasFreeCancellation: true,
            tags: [],
            availableRooms: 1,
            pricePerNight: '8500.00',
            totalPrice: '17000.00',
          },
        ]),
        { status: 200 },
      ),
    )
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <HotelRoomsPage />
      </QueryClientProvider>,
    )
    await waitFor(() =>
      expect(JSON.parse(sessionStorage.getItem('selected-room')!).rooms[0].room.totalPrice).toBe(
        17000,
      ),
    )
  })
})
