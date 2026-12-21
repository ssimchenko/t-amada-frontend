import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import RoomCard from './RoomCard'
import { rooms } from './rooms'

describe('Карточка номера', () => {
  it('показывает данные номера и передаёт его при выборе', () => {
    const onChange = vi.fn()
    render(<RoomCard room={rooms[0]} quantity={0} onChange={onChange} />)
    expect(screen.getByRole('heading', { name: 'Стандарт одноместный' })).toBeInTheDocument()
    expect(screen.getByText('15 000 ₽')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Выбрать' }))
    expect(onChange).toHaveBeenCalledWith(rooms[0], 1)
  })

  it('показывает завтрак только в тегах и выделяет бесплатную отмену бейджем', () => {
    render(
      <RoomCard
        room={{
          ...rooms[0],
          breakfast: true,
          freeCancellation: true,
          amenities: ['Wi-Fi', 'Кондиционер', 'Завтрак включён', 'Smart TV', 'Сейф'],
        }}
        quantity={0}
        onChange={vi.fn()}
      />,
    )
    expect(
      screen.getByText('Wi-Fi · Кондиционер · Завтрак включён · Smart TV · Сейф'),
    ).toBeInTheDocument()
    expect(screen.queryByText(/^Завтрак включён$/)).not.toBeInTheDocument()
    expect(screen.getByText('Бесплатная отмена')).toHaveClass('bg-[#fff7db]')
  })
})
