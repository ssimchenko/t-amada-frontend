import { afterEach, expect, it, vi } from 'vitest'
import { ApiError, apiRequest, isRetryableApiError } from './client'
import { apiErrorMessage } from './errorMessage'

afterEach(() => {
  vi.restoreAllMocks()
})

it.each([
  [500, 'На сервере произошла ошибка'],
  [502, 'Сервис временно недоступен'],
  [504, 'Сервис не ответил вовремя'],
  [429, 'Слишком много запросов'],
] as const)('обрабатывает HTTP %i без технических подробностей', (status, label) => {
  const message = apiErrorMessage(new ApiError({ status, message: 'technical details' }))
  expect(message).toContain(label)
  expect(message).not.toContain('technical details')
})

it('отличает сетевой сбой от отмены запроса', async () => {
  const abort = new DOMException('Aborted', 'AbortError')
  vi.spyOn(globalThis, 'fetch')
    .mockRejectedValueOnce(new TypeError('Failed to fetch'))
    .mockRejectedValueOnce(abort)
  await expect(apiRequest('/test')).rejects.toMatchObject({ status: 0 })
  expect(apiErrorMessage(new ApiError({ status: 0, message: 'Failed to fetch' }))).toContain(
    'Проверьте подключение',
  )
  expect(isRetryableApiError(abort)).toBe(false)
  await expect(apiRequest('/test')).rejects.toBe(abort)
})
