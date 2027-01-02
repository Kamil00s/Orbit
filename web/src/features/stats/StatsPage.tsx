import { useState } from 'react'

import type { Item } from '../../api/client'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { useActivities } from '../../hooks/useActivities'
import { useNow } from '../../hooks/useNow'
import { t } from '../../language/language'
import { ActivityPicker } from './ActivityPicker'
import { ActivityStats } from './ActivityStats'
import { Countdown } from './Countdown'

/** The Stats tab: how much time is left to what matters, and how often something happens. */
export function StatsPage({ onDeleted }: { onDeleted: (item: Item) => void }) {
  const now = useNow()
  const activities = useActivities()
  const [chosenTitle, setChosenTitle] = useState<string | null>(null)

  const all = activities.data ?? []
  // nothing chosen yet, or the chosen one is gone -> the most frequent one
  const shown = all.find((activity) => activity.title === chosenTitle) ?? all[0]

  return (
    <main className="stats-page">
      <div className="stats-page__content">
        <h1 className="page__title">{t('Stats')}</h1>
        <Countdown now={now} onDeleted={onDeleted} />
        <h2 className="stats-page__heading">{t('How often')}</h2>
        {activities.isPending && <div className="skeleton" />}
        {activities.isError && <ErrorMessage error={activities.error} />}
        {activities.isSuccess && shown === undefined && (
          <p className="status">
            {t('Nothing to count yet. An event that happened at least twice, like “gym”, shows up here by itself.')}
          </p>
        )}
        {shown !== undefined && (
          <>
            <ActivityPicker activities={all} shown={shown} onChoose={setChosenTitle} />
            {/* key: another activity starts from the beginning, so its charts grow again */}
            <ActivityStats key={shown.title} activity={shown} now={now} />
          </>
        )}
      </div>
    </main>
  )
}
