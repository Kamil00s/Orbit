import { useState } from 'react'

import { useDebounced } from '../../hooks/useDebounced'
import { useQuickAdd, useQuickAddPreview } from '../../hooks/useQuickAdd'
import { describeDraft } from './describeDraft'
import { QuickAddBar } from './QuickAddBar'

/** Connects the quick add field with the server, which reads the sentence. */
export function QuickAdd() {
  const [text, setText] = useState('')
  const sentence = text.trim()
  const preview = useQuickAddPreview(useDebounced(sentence))
  const quickAdd = useQuickAdd()

  let hint: string | null = null
  if (sentence !== '' && preview.data) hint = describeDraft(preview.data)
  if (sentence === '' && quickAdd.data) hint = `Added: ${describeDraft(quickAdd.data)}`

  function changeText(newText: string) {
    setText(newText)
    quickAdd.reset() // forget the last error or "Added", they were about the previous sentence
  }

  return (
    <QuickAddBar
      text={text}
      onChangeText={changeText}
      onSubmit={() => quickAdd.mutate(sentence, { onSuccess: () => setText('') })}
      hint={hint}
      errorMessage={(quickAdd.error ?? preview.error)?.message ?? null}
      isSaving={quickAdd.isPending}
    />
  )
}
