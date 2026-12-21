import type { BookingType, CreateOrderPayload, OrderValidationIssue } from '@/entities/order'
import { ApiError, apiErrorMessage } from '@/shared/api'

const passengerFields = new Map([
  ['firstName', ['name', 'имя']],
  ['lastName', ['surname', 'фамилию']],
  ['birthDate', ['birth-date', 'дату рождения']],
  ['citizenship', ['citizenship', 'гражданство']],
  ['documentType', ['document', 'тип документа']],
  ['documentNumber', ['document-number', 'номер документа']],
])

const services: Record<BookingType, OrderValidationIssue> = {
  FLIGHT: { target: 'flights', message: 'Проверьте выбранный рейс.' },
  HOTEL: { target: 'hotel', message: 'Проверьте выбранные номера и даты проживания.' },
  TRANSFER: { target: 'transfer', message: 'Проверьте выбранный трансфер.' },
  INSURANCE: { target: 'insurance', message: 'Проверьте выбранную страховку.' },
}

export function orderErrors(error: unknown, payload: CreateOrderPayload): OrderValidationIssue[] {
  const fallback = [{ message: apiErrorMessage(error) }]
  if (!(error instanceof ApiError) || ![400, 422].includes(error.status) || !error.validationErrors)
    return fallback

  const fields: Record<string, string> = {}
  const issues = new Set<OrderValidationIssue>()
  for (const path of Object.keys(error.validationErrors)) {
    const passenger = /^passengers\[(\d+)\]\.(\w+)$/.exec(path)
    const booking = /^bookings\[(\d+)\]/.exec(path)
    if (passenger) {
      const field = passengerFields.get(passenger[2])
      if (field)
        fields['passenger-' + (Number(passenger[1]) + 1) + '-' + field[0]] = 'Проверьте ' + field[1]
    } else if (path === 'customerContact.phone') {
      fields['buyer-phone'] = 'Проверьте номер телефона'
    } else if (path === 'customerContact.email') {
      fields['buyer-email'] = 'Проверьте адрес электронной почты'
    } else if (booking) {
      const step = payload.bookings[Number(booking[1])]
      if (step) issues.add(services[step.type])
    }
  }
  if (Object.keys(fields).length)
    issues.add({
      target: 'passengers',
      fieldErrors: fields,
      message: 'Проверьте отмеченные поля в данных пассажиров и контактах.',
    })
  return issues.size ? [...issues] : fallback
}
