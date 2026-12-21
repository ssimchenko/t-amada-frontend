export type HotelDto = {
  id: string
  name: string
  description?: string | null
  address?: string | null
  city: string
  stars: number
  locationTag?: string | null
  imageUrl?: string | null
  tags: string[]
  hasBreakfast: boolean
  hasFreeCancellation?: boolean
  cancellationPolicy?: string | null
  availableRooms: number
  pricePerNight: string
  totalPrice?: string
}

export type HotelRoomDto = {
  id: string
  hotelId: string
  name: string
  imageUrl: string | null
  category: 'STANDARD' | 'SUITE'
  totalCapacity: number
  capacityAdults: number
  capacityChildren: number
  hasBreakfast: boolean
  hasFreeCancellation: boolean
  tags: string[]
  availableRooms: number
  pricePerNight: string
  totalPrice?: string
}

export type SearchHotelsParams = {
  city?: string
  checkIn?: string
  checkOut?: string
  stars?: number[]
  hasBreakfast?: boolean
  hasFreeCancellation?: boolean
  minPrice?: number
  maxPrice?: number
  adultsCount?: number
  childrenCount?: number
  infantsCount?: number
  guestsCount?: number
}

export type GetHotelRoomsParams = {
  checkIn?: string
  checkOut?: string
}
