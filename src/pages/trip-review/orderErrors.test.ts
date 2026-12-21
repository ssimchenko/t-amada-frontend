import { expect, it } from 'vitest'
import { ApiError } from '@/shared/api'
import { orderErrors } from './orderErrors'

it('связывает поля оркестратора с полями второго пассажира и покупателя', () => {
  const error = new ApiError({
    status: 400,
    message: 'Validation failed',
    validationErrors: {
      'passengers[1].documentNumber': 'invalid',
      'customerContact.phone': 'invalid',
    },
  })
  expect(orderErrors(error, { bookings: [] })).toMatchObject([
    {
      target: 'passengers',
      fieldErrors: {
        'passenger-2-document-number': 'Проверьте номер документа',
        'buyer-phone': 'Проверьте номер телефона',
      },
    },
  ])
})
