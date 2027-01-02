import { useState } from 'react'

import { addDays, startOfDay } from '../../components/calendar/days'
import { useCategories, useSetCategoryCountdown } from '../../hooks/useCategories'
import { useDebounced } from '../../hooks/useDebounced'
import {
  useCountdown,
  useItemsBetween,
  useSearchItems,
  useSetItemCountdown,
} from '../../hooks/useItems'
import { nextEvents } from '../upcoming/nextEvents'
import { CountdownDialog } from './CountdownDialog'
import { canCountDownTo, isPinned } from './timeLeft'

const DAYS_AHEAD = 90
const SUGGESTED = 10

type Props = { now: Date; onClose: () => void }

/** Connects the window for choosing with the server. Every click is saved at once. */
export function ChooseCountdown({ now, onClose }: Props) {
  const [text, setText] = useState('')
  const sentence = text.trim()
  const categories = useCategories()
  const countdown = useCountdown()
  const found = useSearchItems(useDebounced(sentence))
  const today = startOfDay(now)
  const soon = useItemsBetween(today, addDays(today, DAYS_AHEAD))
  const setCategory = useSetCategoryCountdown()
  const setItem = useSetItemCountdown()

  // Nothing typed: the nearest events, then whatever else is chosen. The nearest stay in the same
  // order after a click, otherwise the next click would hit a tile that has just moved there.
  const mine = (soon.data ?? []).filter((item) => canCountDownTo(item, now))
  const nearest = nextEvents(mine, now, SUGGESTED)
  const nearestIds = new Set(nearest.map((item) => item.id))
  const others = (countdown.data ?? []).filter((item) => isPinned(item) && !nearestIds.has(item.id))
  const suggested = [...nearest, ...others]
  const matching = (found.data ?? []).filter((item) => canCountDownTo(item, now))
  const isLoading = sentence === '' ? countdown.isPending || soon.isPending : found.isPending
  // the first one that failed, if any
  const error =
    setCategory.error ?? setItem.error ?? categories.error ?? countdown.error ?? soon.error ?? found.error

  return (
    <CountdownDialog
      categories={categories.data ?? []}
      text={text}
      onChangeText={setText}
      items={sentence === '' ? suggested : matching}
      isLoading={isLoading}
      errorMessage={error?.message ?? null}
      onToggleCategory={(category) =>
        setCategory.mutate({ id: category.id, inCountdown: !category.in_countdown })
      }
      onToggleItem={(item) => setItem.mutate({ id: item.id, inCountdown: !isPinned(item) })}
      onClose={onClose}
    />
  )
}
