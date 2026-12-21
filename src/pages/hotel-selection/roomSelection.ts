import { hotels, type Hotel } from './hotels'
import { getRoomsForHotel, type Room } from './rooms'

export type RoomSelection = {
  hotelId: string
  hotel?: Hotel
  checkIn?: string | null
  checkOut?: string | null
  rooms: { roomId: string; quantity: number; room?: Room }[]
}
export type SelectedRoom = { room: Room; quantity: number }

export function getSelectedHotel(selection: RoomSelection | null): Hotel | undefined {
  if (!selection) return undefined
  if (selection.hotel?.id === selection.hotelId) return selection.hotel
  return hotels.find((hotel) => hotel.id === selection.hotelId)
}

export function readRoomSelection(): RoomSelection | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem('selected-room') || 'null') as
      (RoomSelection & { roomId?: string }) | null
    if (!saved) return null
    const hotel = getSelectedHotel(saved)
    if (!hotel) return null
    const available = getRoomsForHotel(hotel.price)
    const entries = Array.isArray(saved.rooms)
      ? saved.rooms
      : saved.roomId
        ? [{ roomId: saved.roomId, quantity: 1 }]
        : []
    const unique = new Map<string, { roomId: string; quantity: number; room?: Room }>()
    for (const item of entries) {
      const room =
        item.room?.id === item.roomId ? item.room : available.find((r) => r.id === item.roomId)
      if (room && Number.isSafeInteger(item.quantity) && item.quantity > 0)
        unique.set(item.roomId, {
          roomId: item.roomId,
          quantity: item.quantity,
          ...(item.room ? { room: item.room } : {}),
        })
    }
    const rooms = [...unique.values()]
    return rooms.length
      ? {
          hotelId: hotel.id,
          ...(saved.hotel ? { hotel } : {}),
          ...(saved.checkIn ? { checkIn: saved.checkIn } : {}),
          ...(saved.checkOut ? { checkOut: saved.checkOut } : {}),
          rooms,
        }
      : null
  } catch {
    return null
  }
}

export function resolveSelectedRooms(selection: RoomSelection | null): SelectedRoom[] {
  const hotel = getSelectedHotel(selection)
  if (!hotel || !selection) return []
  const available = getRoomsForHotel(hotel.price)
  return selection.rooms.flatMap(({ roomId, quantity, room }) => {
    const found = room?.id === roomId ? room : available.find((item) => item.id === roomId)
    return found ? [{ room: found, quantity }] : []
  })
}

export function getRoomCapacity(rooms: SelectedRoom[]) {
  return rooms.reduce((total, item) => total + item.room.capacity * item.quantity, 0)
}
export function getRoomNightlyTotal(rooms: SelectedRoom[]) {
  return rooms.reduce((total, item) => total + item.room.price * item.quantity, 0)
}
export function getRoomStayTotal(rooms: SelectedRoom[], nights: number | null): number {
  if (!nights) return 0
  return rooms.reduce(
    (total, { room, quantity }) => total + (room.totalPrice ?? room.price * nights) * quantity,
    0,
  )
}
export function getTripPassengerCount() {
  try {
    const search = JSON.parse(sessionStorage.getItem('trip-search') || 'null') as {
      passengers?: { adults?: number; children?: number }
    } | null
    if (!search?.passengers) return 1
    const { adults = 0, children = 0 } = search.passengers
    return adults + children
  } catch {
    return 1
  }
}
