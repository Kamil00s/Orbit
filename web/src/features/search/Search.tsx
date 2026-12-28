import { useState } from 'react'

import type { Item } from '../../api/client'
import { useDebounced } from '../../hooks/useDebounced'
import { useSearchItems } from '../../hooks/useItems'
import { SelectedItem } from '../calendar/SelectedItem'
import { SearchDialog } from './SearchDialog'

type Props = { onDeleted: (item: Item) => void; onClose: () => void }

/** Connects the search window with the server, and opens the clicked result. */
export function Search({ onDeleted, onClose }: Props) {
  const [text, setText] = useState('')
  const [selected, setSelected] = useState<Item | null>(null)
  const sentence = text.trim()
  const results = useSearchItems(useDebounced(sentence))

  return (
    <>
      <SearchDialog
        text={text}
        onChangeText={setText}
        results={sentence === '' ? null : (results.data ?? null)}
        error={results.error}
        onSelect={setSelected}
        onClose={onClose}
      />
      {selected !== null && (
        <SelectedItem
          item={selected}
          onDeleted={(item) => {
            onDeleted(item)
            onClose() // this window would cover the message with "Undo"
          }}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  )
}
