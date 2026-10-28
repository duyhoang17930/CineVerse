export type SeatType = 'single' | 'vip' | 'couple' | 'triple'
export interface SeatGroup {
  id: string
  row: string
  column: number
  places: readonly string[]
  type: SeatType
  sold: boolean
}
export function toggleSeatGroup(
  selected: readonly string[],
  group: SeatGroup,
  limit = 8,
): string[] | null {
  if (group.sold) return null
  if (group.places.every((id) => selected.includes(id)))
    return selected.filter((id) => !group.places.includes(id))
  const next = [...new Set([...selected, ...group.places])]
  return next.length <= limit ? next : null
}
