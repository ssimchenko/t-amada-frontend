import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import HotelCard from './HotelCard'
import { hotels } from './hotels'

describe('HotelCard', () => {
  it('показывает отель и его удобства', () => {
    const onSelect = vi.fn()
    render(<HotelCard hotel={hotels[0]} onSelect={onSelect} />)
    expect(screen.getByRole('heading', { name: hotels[0].name })).toBeInTheDocument()
    expect(screen.getByText(/4 звезды/)).toBeInTheDocument()
    expect(screen.getByText(/Бассейн/)).toBeInTheDocument()
    expect(screen.getByText('от 43 800 ₽')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Выбрать' }))
    expect(onSelect).toHaveBeenCalledWith(hotels[0])
  })

  it('показывает условие отмены бейджем и не выводит отдельную плашку завтрака', () => {
    const onSelect = vi.fn()
    const { rerender } = render(
      <HotelCard
        hotel={{
          ...hotels[0],
          breakfast: true,
          freeCancellation: true,
          cancellationPolicy: 'Бесплатная отмена за 48 часов',
          amenities: ['Бассейн', 'Wi-Fi'],
        }}
        onSelect={onSelect}
      />,
    )
    const freeBadge = screen.getByText('Бесплатная отмена за 48 часов')
    expect(freeBadge).toHaveClass('bg-[#fff7db]')
    expect(screen.queryByText('Завтрак включён')).not.toBeInTheDocument()

    rerender(
      <HotelCard
        hotel={{
          ...hotels[0],
          breakfast: true,
          freeCancellation: false,
          cancellationPolicy: 'Отмена с комиссией 10%',
          amenities: ['Бассейн', 'Завтрак включён'],
        }}
        onSelect={onSelect}
      />,
    )
    const feeBadge = screen.getByText('Отмена с комиссией 10%')
    expect(feeBadge).toHaveClass('bg-[#f2f3f4]')
    expect(screen.queryByText(/^Завтрак включён$/)).not.toBeInTheDocument()
  })
})
