import type { Item } from '../../api/client'
import { itemKey } from '../../components/item/itemTime'

/** Mine and other people's. An event we share is in both lists, but should be drawn once. */
export function mergeItems(mine: Item[], shared: Item[]): Item[] {
  const myKeys = new Set(mine.map(itemKey))
  return [...mine, ...shared.filter((item) => !myKeys.has(itemKey(item)))]
}
