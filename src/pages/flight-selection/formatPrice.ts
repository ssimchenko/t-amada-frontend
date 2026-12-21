function formatPrice(price: number) {
  const rounded = Math.round(Number((price * 100).toFixed(6))) / 100
  const hasFractional = !Number.isInteger(rounded)
  const formattedPrice = rounded
    .toLocaleString('ru-RU', {
      minimumFractionDigits: hasFractional ? 2 : 0,
      maximumFractionDigits: 2,
    })
    .replace(/[\u00a0\u202f]/g, ' ')

  return `${formattedPrice} ₽`
}

export default formatPrice
