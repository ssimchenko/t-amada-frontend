import type { InsuranceDto, SearchInsurancesParams } from '@/entities/insurance'
import type { TripPeriod } from '@/shared/tripPeriodData'
import type { InsurancePlan } from './insurancePlans'
import { getInsuranceDays } from './insurancePrice'
import type { InsuranceSearch } from './insuranceTrip'

function toFiniteNumber(value: string | number | undefined | null): number | undefined {
  if (value === null || value === undefined || value === '') return undefined
  const num = Number(value)
  return Number.isFinite(num) ? num : undefined
}

export function mapInsurance(dto: InsuranceDto): InsurancePlan {
  const risks = Array.isArray(dto.coveredRisks)
    ? dto.coveredRisks.map((item) => item.trim()).filter(Boolean)
    : []
  return {
    id: dto.id,
    name: dto.title,
    planType: dto.planType,
    medicalLimit: toFiniteNumber(dto.coverageAmount) ?? 0,
    price: toFiniteNumber(dto.basePrice ?? dto.price) ?? 0,
    totalPrice: toFiniteNumber(dto.totalPrice),
    coverage: risks,
    detailsCoverage: risks,
    description: dto.exclusions?.trim() ?? '',
  }
}

export function makeInsuranceSearchParams(
  period: TripPeriod,
  search: InsuranceSearch,
): SearchInsurancesParams {
  const days = getInsuranceDays(period)
  const adultsCount = Math.max(1, search?.passengers?.adults ?? 1)
  const childrenCount = Math.max(0, search?.passengers?.children ?? 0)
  const infantsCount = Math.max(0, search?.passengers?.infants ?? 0)

  return {
    ...(days !== null && period.start && period.end
      ? { startDate: period.start, endDate: period.end }
      : {}),
    adultsCount,
    childrenCount,
    infantsCount,
    sortBy: 'price_asc',
  }
}
