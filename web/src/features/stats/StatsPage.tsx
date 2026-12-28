import { useState } from 'react'

import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { useActivities } from '../../hooks/useActivities'
import { useNow } from '../../hooks/useNow'
import { t } from '../../language/language'
import { ActivityPicker } from './ActivityPicker'
import { ActivityStats } from './ActivityStats'

/** The Stats tab: how often something happens, counted from the calendar. */
export function StatsPage() {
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
        {activities.isPending && <div className="skeleton" />}
        {activities.isError && <ErrorMessage error={activities.error} />}
        {activities.isSuccess && shown === undefined && (
          <p className="status">
            {t('Nothing to count yet. An event that happened at least twice, like “siłownia”, shows up here by itself.')}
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
