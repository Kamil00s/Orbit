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
import { canCountDownTo } from './timeLeft'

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

  // Nothing typed: what is already chosen, then the nearest events to choose from
  const chosen = (countdown.data ?? []).filter((item) => item.in_countdown)
  const others = (soon.data ?? []).filter((item) => !item.in_countdown && canCountDownTo(item, now))
  const suggested = [...chosen, ...nextEvents(others, now, SUGGESTED)]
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
      onToggleItem={(item) => setItem.mutate({ id: item.id, inCountdown: !item.in_countdown })}
      onClose={onClose}
    />
  )
}
