import { useState } from 'react'

import type { Item } from '../../api/client'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { useCountdown, useSetItemCountdown } from '../../hooks/useItems'
import { t } from '../../language/language'
import { SelectedItem } from '../calendar/SelectedItem'
import { ChooseCountdown } from './ChooseCountdown'
import { CountdownCard } from './CountdownCard'
import { isPinned } from './timeLeft'

type Props = { now: Date; onDeleted: (item: Item) => void }

/** Everything chosen as important, the nearest first and the biggest. */
export function Countdown({ now, onDeleted }: Props) {
  const countdown = useCountdown()
  const setItem = useSetItemCountdown()
  const [isChoosing, setIsChoosing] = useState(false)
  const [selected, setSelected] = useState<Item | null>(null)

  // just unpinned ones go away at once, before the server answers
  const pinned = (countdown.data ?? []).filter(isPinned)

  return (
    <section>
      <div className="countdown__heading">
        <h2 className="stats-page__heading">{t('Countdown')}</h2>
        <button
          className="button button--outline"
          type="button"
          onClick={() => setIsChoosing(true)}
        >
          {t('Choose')}
        </button>
      </div>
      {countdown.isPending && <div className="skeleton" />}
      {countdown.isError && <ErrorMessage error={countdown.error} />}
      {setItem.isError && <p className="status status--error">{setItem.error.message}</p>}
      {countdown.isSuccess && pinned.length === 0 && (
        <p className="status">
          {t('Nothing to count down to. Choose a whole category, like “Exam”, or single events.')}
        </p>
      )}
      <ul className="countdown">
        {pinned.map((item) => (
          // the id is enough: a series is here only once
          <li key={item.id}>
            <CountdownCard
              item={item}
              now={now}
              onSelect={() => setSelected(item)}
              onUnpin={() => setItem.mutate({ id: item.id, inCountdown: false })}
            />
          </li>
        ))}
      </ul>

      {isChoosing && <ChooseCountdown now={now} onClose={() => setIsChoosing(false)} />}
      {selected !== null && (
        <SelectedItem item={selected} onDeleted={onDeleted} onClose={() => setSelected(null)} />
      )}
    </section>
  )
}
