import { useState } from 'react'

import type { DayItem, SuggestedStep } from '../../api/client'
import { fromDayString, shortDay } from '../../components/calendar/days'
import { isDone } from '../../components/item/itemTime'
import { FormLine } from '../../components/ui/FormLine'
import { Icon } from '../../components/ui/Icon'
import { t } from '../../language/language'

type Props = {
  steps: DayItem[]
  suggested: SuggestedStep[] // empty = nothing to suggest
  onAdd: (text: string) => void
  onAddSuggested: (steps: SuggestedStep[]) => void
  onToggle: (step: DayItem) => void
  onDelete: (step: DayItem) => void
  isSaving: boolean
  errorMessage: string | null
}

/** Steps of a goal or an exam: tick, delete, add. */
export function StepList(props: Props) {
  const { steps, suggested, isSaving, errorMessage } = props
  const [text, setText] = useState('')

  function add() {
    if (text.trim() === '' || isSaving) return
    props.onAdd(text.trim())
    setText('')
  }

  return (
    <FormLine sign={<Icon name="tasks" />}>
      {steps.length > 0 && (
        <ul className="steps">
          {steps.map((step) => (
            <li key={step.id} className={isDone(step) ? 'step step--done' : 'step'}>
              <label className="step__label">
                <input type="checkbox" checked={isDone(step)} onChange={() => props.onToggle(step)} />
                <span className="step__title">{step.title}</span>
              </label>
              {step.due_at !== null && <span>{shortDay(fromDayString(step.due_at))}</span>}
              <button
                className="step__delete"
                type="button"
                onClick={() => props.onDelete(step)}
                aria-label={t('Delete: {title}', { title: step.title })}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        className="input form-line__wide"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return
          event.preventDefault() // otherwise Enter would save and close the whole window
          add()
        }}
        onBlur={add} // on a phone it's easy to forget about Enter
        placeholder={t('Add a step: read chapter 1 by Friday')}
        aria-label={t('Add a step')}
        maxLength={500}
      />
      {suggested.length > 0 && (
        <div className="suggested-steps">
          {suggested.map((step) => (
            <span key={step.title}>
              {step.title}: {shortDay(fromDayString(step.due_at))}
            </span>
          ))}
          <button
            className="pill"
            type="button"
            onClick={() => props.onAddSuggested(suggested)}
            disabled={isSaving}
          >
            {t('Add these steps')}
          </button>
        </div>
      )}
      {errorMessage && <p className="status status--error">{errorMessage}</p>}
    </FormLine>
  )
}
