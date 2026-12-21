import { ApiError } from './client'

export function apiErrorMessage(error: unknown): string {
  const status = error instanceof ApiError ? error.status : undefined
  switch (status) {
    case 0:
      return 'Не удалось связаться с сервисом. Проверьте подключение к интернету и попробуйте ещё раз.'
    case 408:
    case 504:
      return 'Сервис не ответил вовремя. Попробуйте ещё раз.'
    case 502:
    case 503:
      return 'Сервис временно недоступен. Попробуйте позже.'
    case 400:
    case 422:
      return 'Проверьте введённые данные и попробуйте ещё раз.'
    case 401:
    case 403:
      return 'Нет доступа к этим данным.'
    case 404:
      return 'Запрошенные данные не найдены.'
    case 409:
      return 'Данные изменились. Обновите страницу и проверьте состояние заказа.'
    case 429:
      return 'Слишком много запросов. Подождите немного и попробуйте ещё раз.'
    default:
      return status && status >= 500
        ? 'На сервере произошла ошибка. Попробуйте позже.'
        : 'Не удалось выполнить запрос. Попробуйте ещё раз.'
  }
}
