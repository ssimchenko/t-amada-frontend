import { describe, expect, it } from 'vitest'
import { makeInsuranceSearchParams, mapInsurance } from './insuranceApiAdapter'

describe('Адаптер API страховок', () => {
  it('преобразует DTO тарифа с бэкенда в модель фронтенда', () => {
    const mapped = mapInsurance({
      id: 'a0787386-3e27-4d74-a261-74fcde003991',
      title: 'Базовый медицинский полис',
      planType: 'BASIC',
      coverageAmount: '2000000.00',
      coveredRisks: ['Экстренная медицинская помощь', 'Медикаменты по назначению врача'],
      exclusions: 'Хронические заболевания, солнечные ожоги',
      price: '75.00',
      basePrice: '75.00',
      totalPrice: '1215.00',
    })

    expect(mapped).toEqual({
      id: 'a0787386-3e27-4d74-a261-74fcde003991',
      name: 'Базовый медицинский полис',
      planType: 'BASIC',
      medicalLimit: 2000000,
      price: 75,
      totalPrice: 1215,
      coverage: ['Экстренная медицинская помощь', 'Медикаменты по назначению врача'],
      detailsCoverage: ['Экстренная медицинская помощь', 'Медикаменты по назначению врача'],
      description: 'Хронические заболевания, солнечные ожоги',
    })
  })

  it('корректно обрабатывает пустые исключения и отсутствующую итоговую цену', () => {
    const mapped = mapInsurance({
      id: 'ext-1',
      title: 'Расширенный полис',
      planType: 'EXTENDED',
      coverageAmount: '5000000.00',
      coveredRisks: [' Экстренная помощь ', ''],
      exclusions: null,
      price: '90.00',
    })

    expect(mapped.price).toBe(90)
    expect(mapped.totalPrice).toBeUndefined()
    expect(mapped.coverage).toEqual(['Экстренная помощь'])
    expect(mapped.description).toBe('')
  })

  it('формирует параметры поиска с датами и категориями пассажиров', () => {
    expect(
      makeInsuranceSearchParams(
        { start: '2026-11-22', end: '2026-11-27' },
        { passengers: { adults: 2, children: 1, infants: 1 } },
      ),
    ).toEqual({
      startDate: '2026-11-22',
      endDate: '2026-11-27',
      adultsCount: 2,
      childrenCount: 1,
      infantsCount: 1,
      sortBy: 'price_asc',
    })
  })

  it('не передаёт неполный или некорректный период и подставляет значения по умолчанию', () => {
    expect(makeInsuranceSearchParams({ start: '2026-11-22', end: null }, null)).toEqual({
      adultsCount: 1,
      childrenCount: 0,
      infantsCount: 0,
      sortBy: 'price_asc',
    })

    expect(
      makeInsuranceSearchParams(
        { start: '2026-11-27', end: '2026-11-22' },
        { passengers: { adults: 0, children: 2, infants: 1 } },
      ),
    ).toEqual({
      adultsCount: 1,
      childrenCount: 2,
      infantsCount: 1,
      sortBy: 'price_asc',
    })
  })
})
