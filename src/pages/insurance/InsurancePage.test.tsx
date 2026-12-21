import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import InsurancePage from './InsurancePage'
import { insurancePlans, type InsurancePlan } from './insurancePlans'
import { getInsuranceDays } from './insurancePrice'

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }))

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => navigate,
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}))

function fixtureInsurance(plan: InsurancePlan, params: URLSearchParams) {
  const startDate = params.get('startDate')
  const endDate = params.get('endDate')
  const days =
    startDate && endDate ? (getInsuranceDays({ start: startDate, end: endDate }) ?? 1) : 1
  const adults = Number(params.get('adultsCount') ?? '1')
  const children = Number(params.get('childrenCount') ?? '0')
  const totalPrice = (
    Math.round(plan.price * 100 * days * (adults + 0.7 * children)) / 100
  ).toFixed(2)

  return {
    id: plan.id,
    title: plan.name,
    planType: plan.id === 'extended' ? 'EXTENDED' : 'BASIC',
    coverageAmount: plan.medicalLimit.toFixed(2),
    coveredRisks: plan.detailsCoverage,
    exclusions: plan.description,
    price: plan.price.toFixed(2),
    basePrice: plan.price.toFixed(2),
    totalPrice,
  }
}

async function renderInsurancePage() {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const params = new URL(String(input), 'http://localhost').searchParams
    return new Response(
      JSON.stringify(insurancePlans.map((plan) => fixtureInsurance(plan, params))),
      { status: 200 },
    )
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const view = render(
    <QueryClientProvider client={client}>
      <InsurancePage />
    </QueryClientProvider>,
  )
  await waitFor(() => expect(screen.queryByText('Загружаем страховки...')).not.toBeInTheDocument())
  return view
}

describe('Страница страховки', () => {
  beforeEach(() => {
    sessionStorage.clear()
    navigate.mockClear()
  })

  afterEach(() => vi.restoreAllMocks())

  it('показывает в поездке все выбранные номера с общей стоимостью', async () => {
    sessionStorage.setItem(
      'trip-search',
      JSON.stringify({ isOneWay: true, passengers: { adults: 2, children: 1, infants: 0 } }),
    )
    sessionStorage.setItem(
      'selected-room',
      JSON.stringify({
        hotelId: 'sea-galaxy',
        rooms: [
          { roomId: 'standard-single', quantity: 2 },
          { roomId: 'standard-double', quantity: 1 },
        ],
      }),
    )
    sessionStorage.setItem(
      'hotel-period',
      JSON.stringify({ start: '2026-12-01', end: '2026-12-03' }),
    )
    await renderInsurancePage()
    const summary = screen.getByLabelText('Ваша поездка')
    expect(summary).toHaveTextContent('Стандарт одноместный: 43 800 ₽ × 2 × 2 ноч. = 175 200 ₽')
    expect(summary).toHaveTextContent('Стандарт двухместный: 52 800 ₽ × 1 × 2 ноч. = 105 600 ₽')
    expect(summary).toHaveTextContent('280 800 ₽')
  })
  it('переходит к трансферу после выбора страховки при выбранном отеле', async () => {
    sessionStorage.setItem(
      'selected-room',
      JSON.stringify({ hotelId: 'sea-galaxy', roomId: 'standard-single' }),
    )
    await renderInsurancePage()
    fireEvent.click(screen.getByRole('article', { name: 'Базовая защита' }))
    fireEvent.click(screen.getByRole('button', { name: 'Продолжить' }))
    expect(navigate).toHaveBeenCalledWith({ to: '/transfer' })
    expect(JSON.parse(sessionStorage.getItem('selected-insurance')!).planId).toBe('basic')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
  it('переходит к трансферу при пропуске страховки и очищает её выбор', async () => {
    sessionStorage.setItem(
      'selected-room',
      JSON.stringify({ hotelId: 'sea-galaxy', roomId: 'standard-single' }),
    )
    sessionStorage.setItem('selected-insurance', 'basic')
    await renderInsurancePage()
    fireEvent.click(screen.getByRole('button', { name: 'Пропустить этап' }))
    expect(navigate).toHaveBeenCalledWith({ to: '/transfer' })
    expect(sessionStorage.getItem('selected-insurance')).toBeNull()
  })
  it('не переходит к трансферу без дат выбранной страховки', async () => {
    sessionStorage.setItem(
      'selected-room',
      JSON.stringify({ hotelId: 'sea-galaxy', roomId: 'standard-single' }),
    )
    sessionStorage.setItem('trip-search', JSON.stringify({ isOneWay: true }))
    await renderInsurancePage()
    fireEvent.click(screen.getByRole('article', { name: 'Базовая защита' }))
    fireEvent.click(screen.getByRole('button', { name: 'Продолжить' }))
    expect(navigate).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('Выберите начало и окончание периода')
  })
  it('показывает заголовок и варианты', async () => {
    await renderInsurancePage()
    expect(screen.getByRole('heading', { name: 'Выберите страховку' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Базовая защита' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Расширенная защита' })).toBeInTheDocument()
  })
  it('учитывает выбранный номер и перелёт', async () => {
    sessionStorage.setItem(
      'trip-search',
      JSON.stringify({ isOneWay: true, passengers: { adults: 2, children: 0 } }),
    )
    sessionStorage.setItem(
      'selected-flights',
      JSON.stringify({ outbound: 'aeroflot-1', return: null }),
    )
    sessionStorage.setItem(
      'selected-room',
      JSON.stringify({ hotelId: 'sea-galaxy', roomId: 'standard-single' }),
    )
    sessionStorage.setItem(
      'hotel-period',
      JSON.stringify({ start: '2026-12-01', end: '2026-12-03' }),
    )
    await renderInsurancePage()
    expect(screen.getByLabelText('Ваша поездка')).toHaveTextContent('112 480 ₽')
    expect(screen.getByLabelText('Ваша поездка')).toHaveTextContent(
      '43 800 ₽ × 1 × 2 ноч. = 87 600 ₽',
    )
    expect(screen.getByLabelText('Ваша поездка')).toHaveTextContent('2 взрослых')
    expect(screen.getByLabelText('Ваша поездка')).not.toHaveTextContent('Младенцы')
    expect(screen.getByLabelText('Ваша поездка')).toHaveTextContent('Отель')
    expect(screen.getByLabelText('Ваша поездка')).not.toHaveTextContent('Sea Galaxy')
  })
  it('выбирает, меняет и пропускает страховку', async () => {
    const { unmount } = await renderInsurancePage()
    const basic = screen.getByRole('article', { name: 'Базовая защита' })
    fireEvent.click(within(basic).getByRole('button', { name: 'Выбрать' }))
    expect(screen.getByLabelText('Ваша поездка')).toHaveTextContent('Укажите даты')
    const extended = screen.getByRole('article', { name: 'Расширенная защита' })
    fireEvent.click(within(extended).getByRole('button', { name: 'Выбрать' }))
    expect(screen.getByLabelText('Ваша поездка')).toHaveTextContent('Укажите даты')
    unmount()
    await renderInsurancePage()
    expect(
      within(screen.getByRole('article', { name: 'Расширенная защита' })).getByRole('button', {
        name: 'Выбрано',
      }),
    ).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Пропустить этап' }))
    expect(screen.getByLabelText('Ваша поездка')).toHaveTextContent('0 ₽')
    expect(sessionStorage.getItem('selected-insurance')).toBeNull()
    expect(navigate).toHaveBeenCalledWith({ to: '/passengers' })
  })
  it('выбирает страховку нажатием на карточку', async () => {
    await renderInsurancePage()
    const card = screen.getByRole('article', { name: 'Расширенная защита' })
    fireEvent.click(card)
    expect(within(card).getByRole('button', { name: 'Выбрано' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByLabelText('Ваша поездка')).toHaveTextContent('Укажите даты')
  })
  it('открывает описание без выбора и позволяет выбрать страховку в окне', async () => {
    await renderInsurancePage()
    const card = screen.getByRole('article', { name: 'Базовая защита' })
    const details = within(card).getByRole('button', { name: 'Подробнее о покрытии' })
    details.focus()
    fireEvent.click(details)
    const dialog = screen.getByRole('dialog', { name: 'Базовая защита' })
    expect(within(card).getByRole('button', { name: 'Выбрать' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    expect(dialog).toHaveTextContent('600 000 ₽')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Выбрать' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(within(card).getByRole('button', { name: 'Выбрано' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(details).toHaveFocus()
  })
  it('закрывает описание по Escape и нажатию на фон', async () => {
    await renderInsurancePage()
    const details = within(screen.getByRole('article', { name: 'Базовая защита' })).getByRole(
      'button',
      { name: 'Подробнее о покрытии' },
    )
    fireEvent.click(details)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    fireEvent.click(details)
    const dialog = screen.getByRole('dialog')
    fireEvent.click(dialog.parentElement!)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
  it('показывает пассажиров и даты выбранных рейсов без страны и города', async () => {
    sessionStorage.setItem(
      'trip-search',
      JSON.stringify({
        destination: 'Сочи',
        departureDate: '2026-10-12',
        returnDate: '2026-10-18',
        isOneWay: false,
        passengers: { adults: 2, children: 1, infants: 0 },
      }),
    )
    sessionStorage.setItem(
      'selected-flights',
      JSON.stringify({ outbound: 'aeroflot-1', return: 'aeroflot-return' }),
    )
    await renderInsurancePage()
    fireEvent.click(
      within(screen.getByRole('article', { name: 'Базовая защита' })).getByRole('button', {
        name: 'Подробнее о покрытии',
      }),
    )
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent('Для 2 взрослых, 1 ребёнка · 12 октября - 18 октября')
    expect(dialog).not.toHaveTextContent('Россия')
    expect(dialog).not.toHaveTextContent('Сочи')
    expect(dialog).not.toHaveTextContent('Багаж')
    expect(dialog).toHaveTextContent('Не покрываются расходы на лечение хронических заболеваний')
  })
  it('не выдаёт даты билета в одну сторону за период страховки', async () => {
    sessionStorage.setItem(
      'trip-search',
      JSON.stringify({
        destination: 'Сочи',
        departureDate: '2026-10-12',
        isOneWay: true,
        passengers: { adults: 1, children: 0, infants: 0 },
      }),
    )
    sessionStorage.setItem(
      'selected-flights',
      JSON.stringify({ outbound: 'aeroflot-1', return: null }),
    )
    await renderInsurancePage()
    fireEvent.click(
      within(screen.getByRole('article', { name: 'Базовая защита' })).getByRole('button', {
        name: 'Подробнее о покрытии',
      }),
    )
    expect(screen.getByRole('dialog')).toHaveTextContent('Даты страховки не выбраны')
  })
  it('восстанавливает вручную выбранные даты страховки и показывает их в описании', async () => {
    sessionStorage.setItem(
      'trip-search',
      JSON.stringify({
        destination: 'Сочи',
        isOneWay: true,
        passengers: { adults: 1, children: 0, infants: 0 },
      }),
    )
    sessionStorage.setItem(
      'insurance-period',
      JSON.stringify({ start: '2026-12-01', end: '2026-12-07' }),
    )
    await renderInsurancePage()
    expect(screen.getByRole('button', { name: /Начало: 1 декабря 2026/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Окончание: 7 декабря 2026/ })).toBeInTheDocument()
    fireEvent.click(
      within(screen.getByRole('article', { name: 'Базовая защита' })).getByRole('button', {
        name: 'Подробнее о покрытии',
      }),
    )
    expect(screen.getByRole('dialog')).toHaveTextContent('1 декабря - 7 декабря')
  })
  it('не продолжает с выбранной страховкой без дат', async () => {
    sessionStorage.setItem(
      'trip-search',
      JSON.stringify({ isOneWay: true, passengers: { adults: 1, children: 0, infants: 0 } }),
    )
    await renderInsurancePage()
    fireEvent.click(screen.getByRole('article', { name: 'Базовая защита' }))
    fireEvent.click(screen.getByRole('button', { name: 'Продолжить' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Выберите начало и окончание периода')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
  it('считает страховку с учётом скидки для детей и бесплатных младенцев', async () => {
    sessionStorage.setItem(
      'trip-search',
      JSON.stringify({ isOneWay: true, passengers: { adults: 2, children: 1, infants: 1 } }),
    )
    sessionStorage.setItem(
      'insurance-period',
      JSON.stringify({ start: '2026-11-22', end: '2026-11-27' }),
    )
    const { unmount } = await renderInsurancePage()
    const basic = screen.getByRole('article', { name: 'Базовая защита' })
    expect(within(basic).getByText('75 ₽')).toBeInTheDocument()
    expect(basic).toHaveTextContent('1 215 ₽ за всех')
    fireEvent.click(within(basic).getByRole('button', { name: 'Подробнее о покрытии' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent('1 215 ₽')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Выбрать за 1 215 ₽' }))
    const summary = screen.getByLabelText('Ваша поездка')
    expect(summary).toHaveTextContent('1 215 ₽')
    unmount()
    await renderInsurancePage()
    expect(screen.getByLabelText('Ваша поездка')).toHaveTextContent('1 215 ₽')
  })
})
