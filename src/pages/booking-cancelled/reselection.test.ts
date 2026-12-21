import { beforeEach, afterEach, expect, it } from 'vitest'
import type { BookingStepDto } from '@/entities/order'
import { readFlightSelection } from '@/pages/flight-selection/flightSelection'
import { getReselection } from './reselection'

const flight: BookingStepDto = {
  id: '1',
  type: 'FLIGHT',
  price: 1000,
  externalId: null,
  resourceId: 'out',
  status: 'CANCELLED',
  flightDirection: 'OUTBOUND',
}
beforeEach(() => {
  sessionStorage.setItem(
    'trip-search',
    JSON.stringify({
      origin: 'Москва',
      destination: 'Сочи',
      departureDate: '2099-01-02',
      returnDate: '2099-01-05',
    }),
  )
  sessionStorage.setItem('selected-flights', JSON.stringify({ outbound: 'out', return: 'back' }))
  sessionStorage.setItem(
    'selected-room',
    JSON.stringify({ hotelId: 'sea-galaxy', rooms: [{ roomId: 'standard-double', quantity: 1 }] }),
  )
})
afterEach(() => sessionStorage.clear())
it('предлагает другой отель после отказа отеля, даже если билет уже отменён', () => {
  const option = getReselection([
    flight,
    { ...flight, type: 'HOTEL', id: '2', resourceId: 'sea-galaxy', status: 'FAILED' },
  ])
  expect(option?.to).toBe('/hotels')
  option?.prepare()
  expect(sessionStorage.getItem('selected-room')).toBeNull()
  expect(readFlightSelection().outbound).toBe('out')
})
it('сохраняет билет туда при повторном выборе обратного', () => {
  const option = getReselection([
    flight,
    { ...flight, id: '2', resourceId: 'back', flightDirection: 'RETURN', status: 'FAILED' },
  ])
  expect(option).toMatchObject({ to: '/flights', replaceReturn: true })
  option?.prepare()
  expect(readFlightSelection()).toMatchObject({ outbound: 'out', return: null })
})
it('не меняет чужой поиск и не предлагает замену страховки', () => {
  expect(getReselection([{ ...flight, resourceId: 'other' }])).toBeNull()
  expect(getReselection([flight, { ...flight, type: 'INSURANCE', status: 'FAILED' }])).toBeNull()
  expect(readFlightSelection().outbound).toBe('out')
})
