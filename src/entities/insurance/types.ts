export type InsurancePlanType = 'BASIC' | 'EXTENDED'

export type InsuranceDto = {
  id: string
  title: string
  planType: InsurancePlanType | string
  coverageAmount: string
  coveredRisks: string[]
  exclusions?: string | null
  price: string
  basePrice?: string
  totalPrice?: string
}

export type SearchInsurancesParams = {
  planType?: InsurancePlanType
  startDate?: string
  endDate?: string
  daysCount?: number
  adultsCount?: number
  childrenCount?: number
  infantsCount?: number
  sortBy?: 'price_asc' | 'price_desc' | 'default'
}
