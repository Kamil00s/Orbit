import { useRef, useState } from 'react'

import { useCategories } from '../../hooks/useCategories'
import { useDebounced } from '../../hooks/useDebounced'
import { useQuickAdd, useQuickAddPreview } from '../../hooks/useQuickAdd'
import { useShortcuts } from '../../hooks/useShortcuts'
import { t } from '../../language/language'
import { describeDraft, draftDay } from './describeDraft'
import { QuickAddBar } from './QuickAddBar'

type Props = {
  placeholder?: string
  // Only next to the calendar: what it shows now, and how to show another day
  shownDays?: Date[]
  onShowDay?: (day: Date) => void
}

/** Connects the quick add field with the server, which reads the sentence. */
export function QuickAdd({
  placeholder = t('Quick add: dentist tomorrow 9:00'),
  shownDays = [],
  onShowDay,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  useShortcuts({ n: () => inputRef.current?.focus() })
  const [text, setText] = useState('')
  const sentence = text.trim()
  const preview = useQuickAddPreview(useDebounced(sentence))
  const quickAdd = useQuickAdd()
  const categories = useCategories().data ?? []

  let hint: string | null = null
  if (sentence !== '' && preview.data) hint = describeDraft(preview.data, categories)
  if (sentence === '' && quickAdd.data) {
    hint = t('Added: {what}', { what: describeDraft(quickAdd.data, categories) })
  }

  // Added to a day that isn't on the screen -> offer to go there
  const addedDay = quickAdd.data ? draftDay(quickAdd.data) : null
  const isShown = shownDays.some((day) => day.getTime() === addedDay?.getTime())
  const dayToShow = sentence === '' && !isShown ? addedDay : null

  function changeText(newText: string) {
    setText(newText)
    quickAdd.reset() // forget the last error or "Added", they were about the previous sentence
  }

  return (
    <QuickAddBar
      inputRef={inputRef}
      placeholder={placeholder}
      text={text}
      onChangeText={changeText}
      onSubmit={() => quickAdd.mutate(sentence, { onSuccess: () => setText('') })}
      hint={hint}
      onShow={dayToShow && onShowDay ? () => onShowDay(dayToShow) : null}
      errorMessage={(quickAdd.error ?? preview.error)?.message ?? null}
      isSaving={quickAdd.isPending}
    />
  )
}
