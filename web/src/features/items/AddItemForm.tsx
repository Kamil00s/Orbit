import { useState, type FormEvent } from 'react'

type Props = {
  onAdd: (title: string) => void
  isSaving: boolean
}

/** Text field + button. Only the title is required (SPEC.md, rule 2). */
export function AddItemForm({ onAdd, isSaving }: Props) {
  const [title, setTitle] = useState('')

  function handleSubmit(event: FormEvent) {
    event.preventDefault() // stop the browser from reloading the page
    const trimmed = title.trim()
    if (trimmed === '') return
    onAdd(trimmed)
    setTitle('')
  }

  return (
    <form className="add-form" onSubmit={handleSubmit}>
      <input
        className="input"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="Co chcesz dodać?"
        aria-label="Tytuł"
      />
      <button className="button" type="submit" disabled={isSaving}>
        Dodaj
      </button>
    </form>
  )
}
