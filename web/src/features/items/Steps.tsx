import type { Item } from '../../api/client'
import { isDone } from '../../components/item/itemTime'
import { useDeleteItem, useSetCompleted } from '../../hooks/useItems'
import {
  useAddStep,
  useAddSuggestedSteps,
  useSteps,
  useSuggestedSteps,
} from '../../hooks/useSteps'
import { StepList } from './StepList'

/** Connects the steps in the item window with the server. They are saved at once, without "Save",
 * because every step is a separate task. */
export function Steps({ parent }: { parent: Item }) {
  const steps = useSteps(parent.id)
  const suggested = useSuggestedSteps(parent.id)
  const addStep = useAddStep(parent)
  const addSuggested = useAddSuggestedSteps(parent)
  const setCompleted = useSetCompleted()
  const deleteItem = useDeleteItem()
  const error =
    steps.error ?? addStep.error ?? addSuggested.error ?? setCompleted.error ?? deleteItem.error

  return (
    <StepList
      steps={steps.data ?? []}
      suggested={steps.data?.length === 0 ? (suggested.data ?? []) : []}
      onAdd={(text) => addStep.mutate(text)}
      onAddSuggested={(chosen) => addSuggested.mutate(chosen)}
      onToggle={(step) => setCompleted.mutate({ id: step.id, completed: !isDone(step) })}
      onDelete={(step) => deleteItem.mutate({ item: step, scope: 'this' })}
      isSaving={addStep.isPending || addSuggested.isPending}
      errorMessage={error?.message ?? null}
    />
  )
}
