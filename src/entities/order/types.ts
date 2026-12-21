export type OrderStatus =
  | 'NEW'
  | 'PROCESSING'
  | 'AWAITING_USER_CONFIRMATION'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLING'
  | 'CANCELLED'

export type BookingType = 'FLIGHT' | 'HOTEL' | 'INSURANCE' | 'TRANSFER'

export type BookingStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'AWAITING_PRICE_CONFIRMATION'
  | 'CONFIRMED'
  | 'FAILED'
  | 'CANCELLING'
  | 'CANCELLED'

export type FlightDirection = 'OUTBOUND' | 'RETURN'

export type InsurancePlanCode = 'BASIC' | 'EXTENDED'

export type TransferRouteType = 'ONE_WAY' | 'ROUND_TRIP'

export interface HotelRoomPayload {
  id?: string
  roomId?: string
  variantId?: string
  category: string
  tariff: string
  mealType?: string
  price: number
  quantity?: number
  cancellationPolicy?: string
  stayConditions?: string
}

export interface CreateBookingStepPayload {
  type: BookingType
  resourceId: string
  price?: number
  flightDirection?: FlightDirection
  departureDate?: string
  arrivalDate?: string
  roomsCount?: number
  checkIn?: string
  checkOut?: string
  rooms?: HotelRoomPayload[]
  insurancePlan?: InsurancePlanCode
  durationDays?: number
  outboundTime?: string
  returnTime?: string
  transferRouteType?: TransferRouteType
}

export type PassengerType = 'ADULT' | 'CHILD' | 'INFANT'

export type PassengerPayload = {
  id?: string
  type: PassengerType
  firstName: string
  lastName: string
  birthDate: string
  citizenship: string
  documentType: string
  documentNumber: string
}

export interface CustomerContactPayload {
  id?: string
  email: string
  phone: string
}

export interface CreateOrderPayload {
  bookings: CreateBookingStepPayload[]
  passengers?: PassengerPayload[]
  customerContact?: CustomerContactPayload
}

export interface StepErrorDetailsDto {
  statusCode?: number | null
  error?: string | null
  message?: string | null
  path?: string | null
  timestamp?: string | null
}

export interface BookingStepDto {
  id: string
  type: BookingType
  resourceId: string
  status: BookingStatus
  externalId: string | null
  price: number
  roomsCount?: number | null
  checkIn?: string | null
  checkOut?: string | null
  rooms?: HotelRoomPayload[]
  errorCode?: string | null
  errorMessage?: string | null
  userMessage?: string | null
  cancellationReason?: string | null
  errorDetails?: StepErrorDetailsDto | null
  departureDate?: string | null
  arrivalDate?: string | null
  insurancePlan?: InsurancePlanCode | null
  durationDays?: number | null
  proposedPrice?: number | null
  previousPrice?: number | null
  flightDirection?: FlightDirection | null
  destinationAddress?: string | null
  outboundTime?: string | null
  returnTime?: string | null
  transferRouteType?: TransferRouteType | null
}

export interface OrderOperationHistoryDto {
  id: string
  bookingStepId?: string | null
  bookingType?: BookingType | null
  stepType?: BookingType | null
  operationType: string
  status?: string
  httpStatus?: number | null
  errorCode?: string | null
  message?: string | null
  userMessage?: string | null
  cancellationReason?: string | null
  errorDetails?: StepErrorDetailsDto | null
  createdAt: string
}

export interface OrderDto {
  id: string
  status: OrderStatus
  createdAt: string
  updatedAt: string
  basePrice: number
  serviceFee: number
  totalPrice: number
  proposedBasePrice?: number | null
  proposedServiceFee?: number | null
  proposedTotalPrice?: number | null
  bookingSteps: BookingStepDto[]
  passengers?: PassengerPayload[]
  customerContact?: CustomerContactPayload | null
  failureReason?: string | null
  userMessage?: string | null
  operationHistory?: OrderOperationHistoryDto[]
}

export interface OrderPageDto {
  content: OrderDto[]
  totalElements: number
  totalPages: number
  number: number
  size: number
}

export interface ReplaceHotelPayload {
  resourceId: string
  price?: number
  roomsCount?: number
  checkIn?: string
  checkOut?: string
  rooms?: HotelRoomPayload[]
}
