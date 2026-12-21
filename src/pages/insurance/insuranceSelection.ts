import type { TripPeriod } from '@/shared/tripPeriodData'
import { insurancePlans, type InsurancePlan } from './insurancePlans'
import type { InsuranceSearch } from './insuranceTrip'

const SELECTED_INSURANCE_KEY = 'selected-insurance'

export type SavedInsuranceSelection = {
  planId: string
  plan?: InsurancePlan
  periodKey?: string
  passengersKey?: string
}

export function getInsurancePeriodKey(period?: TripPeriod): string {
  return JSON.stringify([period?.start ?? null, period?.end ?? null])
}

export function getInsurancePassengersKey(search?: InsuranceSearch): string {
  return JSON.stringify([
    Math.max(1, search?.passengers?.adults ?? 1),
    Math.max(0, search?.passengers?.children ?? 0),
    Math.max(0, search?.passengers?.infants ?? 0),
  ])
}

export function saveInsuranceSelection(
  plan: InsurancePlan,
  period?: TripPeriod,
  search?: InsuranceSearch,
): void {
  const payload: SavedInsuranceSelection = {
    planId: plan.id,
    plan,
    ...(period ? { periodKey: getInsurancePeriodKey(period) } : {}),
    ...(search !== undefined ? { passengersKey: getInsurancePassengersKey(search) } : {}),
  }
  sessionStorage.setItem(SELECTED_INSURANCE_KEY, JSON.stringify(payload))
}

export function clearInsuranceSelection(): void {
  sessionStorage.removeItem(SELECTED_INSURANCE_KEY)
}

export function readInsuranceSelection(
  period?: TripPeriod,
  search?: InsuranceSearch,
): { planId: string; plan: InsurancePlan | null; matchesContext: boolean } | null {
  const raw = sessionStorage.getItem(SELECTED_INSURANCE_KEY)
  if (!raw) return null

  try {
    const parsed = JSON.parse(raw) as SavedInsuranceSelection | string | null
    if (typeof parsed === 'string') {
      return {
        planId: parsed,
        plan: insurancePlans.find((item) => item.id === parsed) ?? null,
        matchesContext: false,
      }
    }
    if (!parsed || typeof parsed !== 'object' || typeof parsed.planId !== 'string') {
      return null
    }
    const plan =
      parsed.plan?.id === parsed.planId
        ? parsed.plan
        : (insurancePlans.find((item) => item.id === parsed.planId) ?? null)
    const matchesContext = Boolean(
      period &&
      parsed.periodKey === getInsurancePeriodKey(period) &&
      parsed.passengersKey === getInsurancePassengersKey(search ?? null),
    )
    return { planId: parsed.planId, plan, matchesContext }
  } catch {
    return {
      planId: raw,
      plan: insurancePlans.find((item) => item.id === raw) ?? null,
      matchesContext: false,
    }
  }
}
