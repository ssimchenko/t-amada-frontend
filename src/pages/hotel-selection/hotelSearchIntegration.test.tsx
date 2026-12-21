import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import HotelSelectionPage from './HotelSelectionPage'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useNavigate: () => vi.fn(),
}))

describe('hotel search integration', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    sessionStorage.clear()
  })
  it('renders hotels returned by the API', async () => {
    sessionStorage.setItem(
      'trip-search',
      JSON.stringify({
        destination: 'Сочи',
        departureDate: '2026-12-03',
        returnDate: '2026-12-05',
        isOneWay: false,
        passengers: { adults: 2, children: 0, infants: 0 },
      }),
    )
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify([
          {
            id: 'api-hotel',
            name: 'Отель из API',
            city: 'Сочи',
            stars: 4,
            tags: ['Бассейн', 'Спа'],
            hasBreakfast: true,
            hasFreeCancellation: true,
            cancellationPolicy: 'Бесплатная отмена',
            availableRooms: 2,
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
        <HotelSelectionPage />
      </QueryClientProvider>,
    )
    expect(await screen.findByText('Отель из API')).toBeInTheDocument()
    expect(screen.getByText('Бесплатная отмена')).toBeInTheDocument()
    expect(screen.queryByText('Завтрак включён')).not.toBeInTheDocument()
  })
  it('показывает ошибку сервера и кнопку повторного запроса', async () => {
    sessionStorage.setItem(
      'trip-search',
      JSON.stringify({
        destination: 'Сочи',
        departureDate: '2026-12-03',
        returnDate: '2026-12-05',
        isOneWay: false,
        passengers: { adults: 2, children: 0, infants: 0 },
      }),
    )
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'))
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <HotelSelectionPage />
      </QueryClientProvider>,
    )
    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось загрузить отели')
    expect(screen.getByRole('button', { name: 'Повторить' })).toBeInTheDocument()
  })
})
