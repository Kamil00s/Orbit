import type { DayItem } from '../../api/client'
import { isDone } from '../../components/item/itemTime'
import { useAnswerSuggestion, useSuggestion } from '../../hooks/useSuggestion'
import { t } from '../../language/language'
import { SuggestionCard } from './SuggestionCard'

type Props = { items: DayItem[]; onDeleted: (item: DayItem) => void }

/** Connects today's suggestion with the server. */
export function Suggestion({ items, onDeleted }: Props) {
  const suggestion = useSuggestion()
  const answer = useAnswerSuggestion()
  // Taken from the list on the page: when the task was just ticked or got a day, it's not asked
  const item = items.find((one) => one.id === suggestion.data?.id)
  if (item === undefined || isDone(item) || item.due_at !== null) return null

  return (
    <>
      <SuggestionCard
        item={item}
        onAnswer={(chosen) =>
          answer.mutate(
            { id: item.id, answer: chosen },
            { onSuccess: () => chosen === 'never' && onDeleted(item) }, // with "Undo"
          )
        }
        isSaving={answer.isPending}
      />
      {answer.isError && (
        <p className="status status--error">{t('Could not save the change. Try again.')}</p>
      )}
    </>
  )
}
