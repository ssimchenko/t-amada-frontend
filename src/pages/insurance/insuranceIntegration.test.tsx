import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import InsurancePage from './InsurancePage'
import TripReviewPage from '@/pages/trip-review/TripReviewPage'

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
  useNavigate: () => navigate,
}))

const insuranceDtos = [
  {
    id: 'a0787386-3e27-4d74-a261-74fcde003991',
    title: 'Базовый медицинский полис',
    planType: 'BASIC',
    coverageAmount: '2000000.00',
    coveredRisks: [
      'Экстренная медицинская помощь',
      'Амбулаторное лечение',
      'Медикаменты по назначению врача',
      'Медицинская транспортировка',
    ],
    exclusions: 'Хронические заболевания, солнечные ожоги, алкогольное опьянение',
    price: '75.00',
    basePrice: '75.00',
    totalPrice: '1215.00',
  },
  {
    id: '84f2f1a2-a310-49b2-83a6-fdcda97838f2',
    title: 'Премиум Все Включено (Extended Shield)',
    planType: 'EXTENDED',
    coverageAmount: '6000000.00',
    coveredRisks: [
      'Экстренная медицинская помощь в клиниках высшей категории',
      'Экстренная стоматология до $1000',
      'Задержка и отмена рейса',
      'Утрата документов',
    ],
    exclusions: 'Умышленные противоправные действия, военные действия',
    price: '90.00',
    basePrice: '90.00',
    totalPrice: '1458.00',
  },
]

function seedRoundTrip() {
  sessionStorage.setItem(
    'trip-search',
    JSON.stringify({
      origin: 'Москва',
      destination: 'Сочи',
      departureDate: '2026-11-22',
      returnDate: '2026-11-27',
      isOneWay: false,
      passengers: { adults: 2, children: 1, infants: 1, travelClass: 'economy' },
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
}

function renderInsurancePage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <InsurancePage />
    </QueryClientProvider>,
  )
}

describe('API страховок', () => {
  beforeEach(() => {
    sessionStorage.clear()
    localStorage.clear()
    navigate.mockClear()
    seedRoundTrip()
  })

  afterEach(() => vi.restoreAllMocks())

  it('загружает тарифы с бэкенда, передаёт даты и категории пассажиров и сохраняет выбор для Review', async () => {
    let resolveRequest!: (value: Response) => void
    const pendingPromise = new Promise<Response>((resolve) => {
      resolveRequest = resolve
    })
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(pendingPromise)

    const view = renderInsurancePage()

    expect(screen.getByText('Загружаем страховки...')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Продолжить' })).toBeDisabled()

    resolveRequest(new Response(JSON.stringify(insuranceDtos), { status: 200 }))

    const basicCard = await screen.findByRole('article', { name: 'Базовый медицинский полис' })
    expect(basicCard).toHaveTextContent('2 000 000 ₽')
    expect(basicCard).toHaveTextContent('Экстренная медицинская помощь')
    expect(basicCard).toHaveTextContent('75 ₽')
    expect(basicCard).toHaveTextContent('1 215 ₽ за всех')
    expect(basicCard).not.toHaveTextContent(/багаж/i)

    const extendedCard = screen.getByRole('article', {
      name: 'Премиум Все Включено (Extended Shield)',
    })
    expect(extendedCard).toHaveTextContent('90 ₽')
    expect(extendedCard).toHaveTextContent('1 458 ₽ за всех')
    expect(extendedCard).not.toHaveTextContent(/багаж/i)

    const url = new URL(String(fetchMock.mock.calls[0][0]), 'http://localhost')
    expect(url.pathname).toBe('/api/v1/insurance/search')
    expect(url.searchParams.get('startDate')).toBe('2026-11-22')
    expect(url.searchParams.get('endDate')).toBe('2026-11-27')
    expect(url.searchParams.get('adultsCount')).toBe('2')
    expect(url.searchParams.get('childrenCount')).toBe('1')
    expect(url.searchParams.get('infantsCount')).toBe('1')

    fireEvent.click(within(basicCard).getByRole('button', { name: 'Подробнее о покрытии' }))
    const dialog = screen.getByRole('dialog', { name: 'Базовый медицинский полис' })
    expect(dialog).toHaveTextContent('Исключения')
    expect(dialog).toHaveTextContent(
      'Хронические заболевания, солнечные ожоги, алкогольное опьянение',
    )
    expect(dialog).toHaveTextContent(
      'Для 2 взрослых, 1 ребёнка, 1 младенца · 22 ноября - 27 ноября',
    )

    fireEvent.click(within(dialog).getByRole('button', { name: 'Выбрать за 1 215 ₽' }))

    expect(screen.getByLabelText('Ваша поездка')).toHaveTextContent('1 215 ₽')
    expect(screen.getByLabelText('Ваша поездка')).toHaveTextContent('55 215 ₽')

    fireEvent.click(screen.getByRole('button', { name: 'Продолжить' }))
    expect(navigate).toHaveBeenCalledWith({ to: '/passengers' })

    view.unmount()

    const reviewClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={reviewClient}>
        <TripReviewPage />
      </QueryClientProvider>,
    )
    const reviewInsurance = screen.getByRole('heading', { name: 'Страховка' }).closest('article')!
    expect(within(reviewInsurance).getByText('Базовый медицинский полис')).toBeInTheDocument()
    expect(
      within(reviewInsurance).getByText(/4 пассажиров · 22 ноября – 27 ноября/),
    ).toBeInTheDocument()
    expect(screen.getByText('1 215 ₽')).toBeInTheDocument()
  })

  it('показывает пустое состояние, когда бэкенд не вернул тарифов', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('[]', { status: 200 }))

    renderInsurancePage()

    expect(await screen.findByText('Нет доступных страховых тарифов.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Продолжить' })).toBeDisabled()
  })

  it('обрабатывает ошибку загрузки, позволяет повторить запрос или пропустить этап', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new Error('network error'))
      .mockResolvedValueOnce(new Response(JSON.stringify(insuranceDtos), { status: 200 }))

    renderInsurancePage()

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Не удалось загрузить страховки')
    expect(screen.getByRole('button', { name: 'Продолжить' })).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))

    expect(
      await screen.findByRole('article', { name: 'Базовый медицинский полис' }),
    ).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('позволяет пропустить этап при ошибке загрузки и очищает прошлый выбор', async () => {
    sessionStorage.setItem('selected-insurance', JSON.stringify({ planId: insuranceDtos[0].id }))
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('network error'))

    renderInsurancePage()

    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось загрузить страховки')
    fireEvent.click(screen.getByRole('button', { name: 'Пропустить этап' }))

    expect(sessionStorage.getItem('selected-insurance')).toBeNull()
    expect(navigate).toHaveBeenCalledWith({ to: '/passengers' })
  })

  it('обновляет сохранённую стоимость страховки при повторном ответе бэкенда', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify(insuranceDtos), { status: 200 }))

    const view = renderInsurancePage()
    fireEvent.click(await screen.findByRole('article', { name: 'Базовый медицинский полис' }))
    await waitFor(() =>
      expect(JSON.parse(sessionStorage.getItem('selected-insurance')!).plan.totalPrice).toBe(1215),
    )
    view.unmount()

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify([{ ...insuranceDtos[0], totalPrice: '1350.00' }, insuranceDtos[1]]),
        { status: 200 },
      ),
    )

    renderInsurancePage()
    await waitFor(() =>
      expect(JSON.parse(sessionStorage.getItem('selected-insurance')!).plan.totalPrice).toBe(1350),
    )
    expect(screen.getByLabelText('Ваша поездка')).toHaveTextContent('1 350 ₽')
  })
})
