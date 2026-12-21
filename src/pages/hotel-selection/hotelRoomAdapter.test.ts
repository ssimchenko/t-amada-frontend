import { describe, expect, it } from 'vitest'
import { mapHotelRoom } from './hotelApiAdapter'
import type { HotelRoomDto } from '@/entities/hotel'

describe('hotel room adapter', () => {
  it('uses the server category, total capacity, price and conditions', () => {
    const dto: HotelRoomDto = {
      id: 'room-1',
      hotelId: 'hotel-1',
      name: 'Люкс',
      category: 'SUITE',
      totalCapacity: 3,
      imageUrl: null,
      capacityAdults: 2,
      capacityChildren: 1,
      hasBreakfast: true,
      hasFreeCancellation: true,
      tags: [],
      availableRooms: 2,
      pricePerNight: '8500.00',
      totalPrice: '17000.00',
    }
    const room = mapHotelRoom(dto)
    expect(room).toMatchObject({
      id: 'room-1',
      capacity: 3,
      category: 'suite',
      price: 8500,
      totalPrice: 17000,
      availableRooms: 2,
      freeCancellation: true,
    })
  })
})
