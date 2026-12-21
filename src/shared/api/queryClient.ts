import { QueryClient } from '@tanstack/react-query'
import { isRetryableApiError } from './client'

export function createAppQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        networkMode: 'always',
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) =>
          navigator.onLine !== false && failureCount < 2 && isRetryableApiError(error),
        retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10_000),
      },
      mutations: {
        networkMode: 'always',
        retry: false,
      },
    },
  })
}

export const queryClient = createAppQueryClient()
