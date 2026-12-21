import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiRequest, createRequestId, type ApiError } from '@/shared/api'
import type {
  CreateOrderPayload,
  OrderDto,
  OrderOperationHistoryDto,
  OrderPageDto,
  OrderStatus,
  ReplaceHotelPayload,
} from './types'

export const orderKeys = {
  all: ['orders'] as const,
  lists: () => [...orderKeys.all, 'list'] as const,
  list: (params?: { status?: OrderStatus; page?: number; size?: number }) =>
    [...orderKeys.lists(), params ?? {}] as const,
  details: () => [...orderKeys.all, 'detail'] as const,
  detail: (orderId: string) => [...orderKeys.details(), orderId] as const,
  history: (orderId: string) => [...orderKeys.detail(orderId), 'history'] as const,
}

export function ordersListQueryOptions(
  params?: { status?: OrderStatus; page?: number; size?: number },
  enabled = true,
) {
  return queryOptions({
    queryKey: orderKeys.list(params),
    queryFn: ({ signal }) =>
      apiRequest<OrderPageDto>('/api/v1/orders', {
        method: 'GET',
        params: {
          status: params?.status,
          page: params?.page ?? 0,
          size: params?.size ?? 20,
        },
        signal,
      }),
    enabled,
    staleTime: 10_000,
  })
}

export function orderDetailQueryOptions(orderId: string, enabled = Boolean(orderId)) {
  return queryOptions({
    queryKey: orderKeys.detail(orderId),
    queryFn: ({ signal }) =>
      apiRequest<OrderDto>(`/api/v1/orders/${encodeURIComponent(orderId)}`, {
        method: 'GET',
        signal,
      }),
    enabled,
    staleTime: 2_000,
  })
}

export function orderHistoryQueryOptions(orderId: string, enabled = Boolean(orderId)) {
  return queryOptions({
    queryKey: orderKeys.history(orderId),
    queryFn: ({ signal }) =>
      apiRequest<OrderOperationHistoryDto[]>(
        `/api/v1/orders/${encodeURIComponent(orderId)}/history`,
        {
          method: 'GET',
          signal,
        },
      ),
    enabled,
    staleTime: 2_000,
  })
}

export function useOrdersListQuery(
  params?: { status?: OrderStatus; page?: number; size?: number },
  enabled = true,
  refetchInterval?: ReturnType<typeof ordersListQueryOptions>['refetchInterval'],
) {
  return useQuery({
    ...ordersListQueryOptions(params, enabled),
    ...(refetchInterval !== undefined ? { refetchInterval } : {}),
  })
}

export function useOrderQuery(
  orderId: string,
  enabled = Boolean(orderId),
  refetchInterval?: ReturnType<typeof orderDetailQueryOptions>['refetchInterval'],
) {
  return useQuery({
    ...orderDetailQueryOptions(orderId, enabled),
    ...(refetchInterval !== undefined ? { refetchInterval } : {}),
  })
}

export function useOrderHistoryQuery(
  orderId: string,
  enabled = Boolean(orderId),
  refetchInterval?: ReturnType<typeof orderHistoryQueryOptions>['refetchInterval'],
) {
  return useQuery({
    ...orderHistoryQueryOptions(orderId, enabled),
    ...(refetchInterval !== undefined ? { refetchInterval } : {}),
  })
}

export function useCreateOrderMutation() {
  const queryClient = useQueryClient()

  return useMutation<
    OrderDto,
    ApiError,
    { payload: CreateOrderPayload; idempotencyKey?: string; start?: boolean; async?: boolean }
  >({
    mutationFn: ({ payload, idempotencyKey, start, async }) =>
      apiRequest<OrderDto, CreateOrderPayload>('/api/v1/orders', {
        method: 'POST',
        params: {
          ...(start !== undefined ? { start } : {}),
          ...(async !== undefined ? { async } : {}),
        },
        body: payload,
        idempotencyKey: idempotencyKey ?? createRequestId(),
      }),
    onSuccess: (createdOrder) => {
      queryClient.setQueryData(orderKeys.detail(createdOrder.id), createdOrder)
    },
  })
}

interface OrderRollbackContext {
  previousOrder: OrderDto | undefined
}

interface OptimisticOrderMutationConfig<TVariables> {
  mutationFn: (variables: TVariables) => Promise<OrderDto>
  applyOptimistic: (order: OrderDto, variables: TVariables) => OrderDto
}

function useOptimisticOrderMutation<TVariables = void>(
  orderId: string,
  { mutationFn, applyOptimistic }: OptimisticOrderMutationConfig<TVariables>,
) {
  const queryClient = useQueryClient()
  const detailKey = orderKeys.detail(orderId)
  const historyKey = orderKeys.history(orderId)

  return useMutation<OrderDto, ApiError, TVariables, OrderRollbackContext>({
    mutationFn,
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: detailKey })
      const previousOrder = queryClient.getQueryData<OrderDto>(detailKey)

      if (previousOrder) {
        queryClient.setQueryData<OrderDto>(detailKey, applyOptimistic(previousOrder, variables))
      }

      return { previousOrder }
    },
    onError: (_error, _variables, context) => {
      if (context?.previousOrder) {
        queryClient.setQueryData(detailKey, context.previousOrder)
      }
    },
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: detailKey }),
        queryClient.invalidateQueries({ queryKey: historyKey }),
      ])
    },
  })
}

export function useStartOrderMutation(orderId: string) {
  return useOptimisticOrderMutation(orderId, {
    mutationFn: () =>
      apiRequest<OrderDto>(`/api/v1/orders/${encodeURIComponent(orderId)}/start-async`, {
        method: 'POST',
      }),
    applyOptimistic: (order) => ({ ...order, status: 'PROCESSING' }),
  })
}

// The orchestrator decides the status of every pending step in one request.
function usePriceDecision(orderId: string, action: 'confirm-price' | 'reject-price') {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () =>
      apiRequest<OrderDto>('/api/v1/orders/' + encodeURIComponent(orderId) + '/' + action, {
        method: 'POST',
        params: action === 'confirm-price' ? { async: true } : undefined,
      }),
    onSettled: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: orderKeys.detail(orderId) }),
        client.invalidateQueries({ queryKey: orderKeys.lists() }),
      ])
    },
  })
}

export function useConfirmPriceMutation(orderId: string) {
  return usePriceDecision(orderId, 'confirm-price')
}

export function useRejectPriceMutation(orderId: string) {
  return usePriceDecision(orderId, 'reject-price')
}

export function useReplaceHotelMutation(orderId: string) {
  return useOptimisticOrderMutation<ReplaceHotelPayload>(orderId, {
    mutationFn: (payload) =>
      apiRequest<OrderDto, ReplaceHotelPayload>(
        `/api/v1/orders/${encodeURIComponent(orderId)}/hotel/replace`,
        {
          method: 'POST',
          body: payload,
        },
      ),
    applyOptimistic: (order, payload) => ({
      ...order,
      bookingSteps: order.bookingSteps.map((step) =>
        step.type === 'HOTEL'
          ? {
              ...step,
              resourceId: payload.resourceId,
              status: 'PENDING',
              roomsCount: payload.roomsCount ?? step.roomsCount,
              rooms: payload.rooms ?? step.rooms,
              errorCode: null,
              errorMessage: null,
              userMessage: null,
            }
          : step,
      ),
    }),
  })
}

export function useCancelStepMutation(orderId: string) {
  return useOptimisticOrderMutation<string>(orderId, {
    mutationFn: (stepId) =>
      apiRequest<OrderDto>(
        `/api/v1/orders/${encodeURIComponent(orderId)}/steps/${encodeURIComponent(stepId)}/cancel`,
        {
          method: 'POST',
        },
      ),
    applyOptimistic: (order, stepId) => ({
      ...order,
      bookingSteps: order.bookingSteps.map((step) =>
        step.id === stepId ? { ...step, status: 'CANCELLING' } : step,
      ),
    }),
  })
}

export function useCancelOrderMutation(orderId: string) {
  return useOptimisticOrderMutation(orderId, {
    mutationFn: () =>
      apiRequest<OrderDto>(`/api/v1/orders/${encodeURIComponent(orderId)}/cancel`, {
        method: 'POST',
      }),
    applyOptimistic: (order) => ({ ...order, status: 'CANCELLING' }),
  })
}
