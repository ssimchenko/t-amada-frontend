import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { orderKeys } from './api'
import type {
  BookingStatus,
  BookingStepDto,
  BookingType,
  OrderDto,
  OrderStatus,
  StepErrorDetailsDto,
} from './types'

interface OrderStatusEventData {
  status: OrderStatus
}

interface StepStatusEventData {
  stepId: string
  status: BookingStatus
  externalId?: string | null
}

interface StepPriceChangedEventData {
  stepId: string
  oldPrice: number
  newPrice: number
  userMessage?: string | null
}

interface OrderAwaitingConfirmationEventData {
  proposedTotalPrice: number
  userMessage?: string | null
}

interface StepFailedEventData {
  stepId: string
  errorCode?: string | null
  errorMessage?: string | null
  userMessage?: string | null
  errorDetails?: StepErrorDetailsDto | null
}

interface StepCancelledEventData {
  stepId: string
  status: BookingStatus
  cancellationReason?: string | null
}

interface OrderTerminalEventData {
  failureReason?: string | null
  userMessage?: string | null
}

const DEFAULT_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? ''

function parseEventJson<T>(event: Event): T | null {
  try {
    return JSON.parse((event as MessageEvent<string>).data) as T
  } catch {
    return null
  }
}

export function useOrderEvents(orderId: string, enabled: boolean): void {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!enabled || !orderId || typeof EventSource === 'undefined') return

    const base = DEFAULT_BASE_URL.endsWith('/') ? DEFAULT_BASE_URL.slice(0, -1) : DEFAULT_BASE_URL
    const source = new EventSource(`${base}/api/v1/orders/${encodeURIComponent(orderId)}/events`)
    const detailKey = orderKeys.detail(orderId)
    const historyKey = orderKeys.history(orderId)

    const invalidate = () => {
      void queryClient.invalidateQueries({ queryKey: detailKey })
      void queryClient.invalidateQueries({ queryKey: historyKey })
    }

    const patchOrder = (updater: (order: OrderDto) => OrderDto) => {
      queryClient.setQueryData<OrderDto>(detailKey, (current) =>
        current ? updater(current) : current,
      )
    }

    const patchStep = (stepId: string, updater: (step: BookingStepDto) => BookingStepDto) => {
      patchOrder((current) => ({
        ...current,
        bookingSteps: current.bookingSteps.map((step) =>
          step.id === stepId ? updater(step) : step,
        ),
      }))
    }

    const on = <T>(eventName: string, handler: (data: T) => void) => {
      source.addEventListener(eventName, (event) => {
        const data = parseEventJson<T>(event)
        if (data) handler(data)
      })
    }

    on<OrderStatusEventData>('order-status', (data) => {
      patchOrder((current) => ({ ...current, status: data.status }))
      invalidate()
    })

    on<StepStatusEventData>('step-status', (data) => {
      patchStep(data.stepId, (step) => ({
        ...step,
        status: data.status,
        externalId: data.externalId ?? step.externalId,
      }))
      void queryClient.invalidateQueries({ queryKey: historyKey })
    })

    on<StepPriceChangedEventData>('step-price-changed', (data) => {
      patchStep(data.stepId, (step) => ({
        ...step,
        status: 'AWAITING_PRICE_CONFIRMATION',
        previousPrice: data.oldPrice,
        proposedPrice: data.newPrice,
        userMessage: data.userMessage ?? step.userMessage,
      }))
      invalidate()
    })

    on<OrderAwaitingConfirmationEventData>('order-awaiting-confirmation', (data) => {
      patchOrder((current) => ({
        ...current,
        status: 'AWAITING_USER_CONFIRMATION',
        proposedTotalPrice: data.proposedTotalPrice,
        userMessage: data.userMessage ?? current.userMessage,
      }))
      invalidate()
    })

    on<StepFailedEventData>('step-failed', (data) => {
      patchStep(data.stepId, (step) => ({
        ...step,
        status: 'FAILED',
        errorCode: data.errorCode ?? step.errorCode,
        errorMessage: data.errorMessage ?? step.errorMessage,
        userMessage: data.userMessage ?? step.userMessage,
        errorDetails: data.errorDetails ?? step.errorDetails,
      }))
      invalidate()
    })

    on<StepCancelledEventData>('step-cancelled', (data) => {
      patchStep(data.stepId, (step) => ({
        ...step,
        status: data.status,
        cancellationReason: data.cancellationReason ?? step.cancellationReason,
      }))
      invalidate()
    })

    on<OrderTerminalEventData>('order-completed', () => {
      patchOrder((current) => ({ ...current, status: 'COMPLETED' }))
      invalidate()
      source.close()
    })

    on<OrderTerminalEventData>('order-cancelled', (data) => {
      patchOrder((current) => ({
        ...current,
        status: 'CANCELLED',
        failureReason: data.failureReason || current.failureReason,
        userMessage: data.userMessage || current.userMessage,
      }))
      invalidate()
      source.close()
    })

    return () => {
      source.close()
    }
  }, [orderId, enabled, queryClient])
}

export type { BookingType }
