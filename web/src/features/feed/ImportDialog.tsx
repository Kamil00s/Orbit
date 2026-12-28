import { useState } from 'react'

import type { Category, ImportResult } from '../../api/client'
import { CategorySelect } from '../../components/category/CategorySelect'
import { Dialog } from '../../components/ui/Dialog'
import { NewCategory } from '../categories/NewCategory'
import { t } from '../../language/language'
import { ImportSummary } from './ImportSummary'

type Props = {
  categories: Category[]
  result: ImportResult | null // null = nothing imported yet
  onImport: (file: File, categoryId: number | null) => void
  onClose: () => void
  isBusy: boolean
  errorMessage: string | null
}

/** Choosing a calendar file, and then what was imported from it. */
export function ImportDialog({
  categories,
  result,
  onImport,
  onClose,
  isBusy,
  errorMessage,
}: Props) {
  const [file, setFile] = useState<File | null>(null)
  const [categoryId, setCategoryId] = useState('') // '' = no category
  const [isAddingCategory, setIsAddingCategory] = useState(false)

  if (result !== null) {
    return (
      <Dialog title={t('Import finished')} onClose={onClose}>
        <ImportSummary result={result} />
        <div className="dialog__actions">
          <button className="button" type="button" onClick={onClose}>
            {t('Done')}
          </button>
        </div>
      </Dialog>
    )
  }

  return (
    <>
      <Dialog title={t('Import a calendar')} onClose={onClose}>
        <form
          className="item-form"
          onSubmit={(event) => {
            event.preventDefault() // without this the browser would reload the page
            if (file !== null) onImport(file, categoryId === '' ? null : Number(categoryId))
          }}
        >
          <p className="status">
            {t('Choose an .ics file. In Apple Calendar on a Mac: File → Export → Export. Guests are written in the notes. Alerts are not imported.')}
          </p>
          <input
            className="input"
            type="file"
            accept=".ics,text/calendar"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            aria-label={t('Calendar file')}
          />
          <CategorySelect
            categories={categories}
            value={categoryId}
            onChange={setCategoryId}
            onAddNew={() => setIsAddingCategory(true)}
          />
          <p className="status">{t('Categories saved in the file stay; this one is for the rest.')}</p>
          {errorMessage && <p className="status status--error">{errorMessage}</p>}
          <div className="dialog__actions">
            <button className="button" type="submit" disabled={file === null || isBusy}>
              {isBusy ? t('Importing…') : t('Import')}
            </button>
            <button className="button button--quiet" type="button" onClick={onClose}>
              {t('Cancel')}
            </button>
          </div>
        </form>
      </Dialog>
      {isAddingCategory && (
        <NewCategory
          onCreated={(category) => setCategoryId(String(category.id))}
          onClose={() => setIsAddingCategory(false)}
        />
      )}
    </>
  )
}
