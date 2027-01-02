import { useState } from 'react'

import type { Item } from '../../api/client'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { useCountdown } from '../../hooks/useItems'
import { t } from '../../language/language'
import { SelectedItem } from '../calendar/SelectedItem'
import { ChooseCountdown } from './ChooseCountdown'
import { CountdownCard } from './CountdownCard'

type Props = { now: Date; onDeleted: (item: Item) => void }

/** Everything chosen as important, the nearest first and the biggest. */
export function Countdown({ now, onDeleted }: Props) {
  const countdown = useCountdown()
  const [isChoosing, setIsChoosing] = useState(false)
  const [selected, setSelected] = useState<Item | null>(null)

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
      {countdown.data?.length === 0 && (
        <p className="status">
          {t('Nothing to count down to. Choose a whole category, like “Exam”, or single events.')}
        </p>
      )}
      <ul className="countdown">
        {countdown.data?.map((item) => (
          // the id is enough: a series is here only once
          <li key={item.id}>
            <CountdownCard item={item} now={now} onSelect={() => setSelected(item)} />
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
