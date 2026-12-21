import { afterEach, describe, expect, it } from 'vitest'
import {
  getRoomCapacity,
  getRoomStayTotal,
  getTripPassengerCount,
  readRoomSelection,
  resolveSelectedRooms,
  getSelectedHotel,
} from './roomSelection'

describe('real hotel selection', () => {
  afterEach(() => sessionStorage.clear())
  it('restores hotel and room data without mock catalog', () => {
    const hotel = {
      id: 'real-hotel',
      name: 'Реальный отель',
      address: '',
      stars: 4,
      description: '',
      details: '',
      amenities: [],
      price: 5000,
      image: '',
      breakfast: false,
    }
    const room = {
      id: 'real-room',
      name: 'Люкс',
      capacity: 3,
      category: 'suite',
      amenities: [],
      price: 5000,
      availableRooms: 2,
    }
    sessionStorage.setItem(
      'selected-room',
      JSON.stringify({ hotelId: hotel.id, hotel, rooms: [{ roomId: room.id, quantity: 2, room }] }),
    )
    const selected = readRoomSelection()
    expect(getSelectedHotel(selected)?.name).toBe('Реальный отель')
    expect(getRoomCapacity(resolveSelectedRooms(selected))).toBe(6)
  })
  it('counts adults and children, excluding infants', () => {
    sessionStorage.setItem(
      'trip-search',
      JSON.stringify({ passengers: { adults: 2, children: 1, infants: 1 } }),
    )
    expect(getTripPassengerCount()).toBe(3)
  })
  it('uses the server total price for each selected room', () => {
    const room = {
      id: 'real-room',
      name: 'Люкс',
      capacity: 3,
      category: 'suite' as const,
      amenities: [],
      price: 5000,
      totalPrice: 17100,
    }
    expect(getRoomStayTotal([{ room, quantity: 2 }], 2)).toBe(34200)
  })
})
