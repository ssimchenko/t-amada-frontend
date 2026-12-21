import { transferOptions, type TransferOption } from './transferOptions'

export type TransferSelection = {
  optionId: string
  option?: TransferOption
  roundTrip: boolean
  hotelId: string
  flightKey: string
}

export function readTransferSelection(
  hotelId: string | undefined,
  passengers: number,
  flightKey: string,
) {
  try {
    const saved = JSON.parse(
      sessionStorage.getItem('selected-transfer') || 'null',
    ) as TransferSelection | null
    if (!saved) return { selection: null, invalid: false }
    const option =
      saved.option?.id === saved.optionId
        ? saved.option
        : transferOptions.find((item) => item.id === saved.optionId)
    if (
      !hotelId ||
      saved.hotelId !== hotelId ||
      saved.flightKey !== flightKey ||
      !option ||
      option.capacity < passengers ||
      (option.availableCount !== undefined && option.availableCount <= 0) ||
      typeof saved.roundTrip !== 'boolean'
    ) {
      sessionStorage.removeItem('selected-transfer')
      return { selection: null, invalid: true }
    }
    return { selection: { ...saved, option }, invalid: false }
  } catch {
    sessionStorage.removeItem('selected-transfer')
    return { selection: null, invalid: true }
  }
}

export function clearTransfer() {
  const existed = Boolean(sessionStorage.getItem('selected-transfer'))
  sessionStorage.removeItem('selected-transfer')
  sessionStorage.removeItem('transfer-schedule')
  return existed
}
