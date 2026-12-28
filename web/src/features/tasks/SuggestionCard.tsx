import type { DayItem, SuggestionAnswer } from '../../api/client'
import { t } from '../../language/language'

type Props = {
  item: DayItem
  onAnswer: (answer: SuggestionAnswer) => void
  isSaving: boolean
}

/** Once a day: one task without a day, so that the list doesn't become a graveyard. */
export function SuggestionCard({ item, onAnswer, isSaving }: Props) {
  const answers: { answer: SuggestionAnswer; label: string }[] = [
    { answer: 'today', label: t('Today') },
    { answer: 'later', label: t('Not now') },
    { answer: 'never', label: t("I don't want it anymore") },
  ]

  return (
    <section className="suggestion">
      <p className="suggestion__text">
        {t('Maybe today?')} <strong>{item.title}</strong>
      </p>
      <div className="suggestion__answers">
        {answers.map(({ answer, label }) => (
          <button
            key={answer}
            className="toggle-button"
            type="button"
            onClick={() => onAnswer(answer)}
            disabled={isSaving}
          >
            {label}
          </button>
        ))}
      </div>
    </section>
  )
}
