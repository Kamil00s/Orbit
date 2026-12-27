import { useCategories } from '../../hooks/useCategories'
import { useImport } from '../../hooks/useImport'
import { ImportDialog } from './ImportDialog'

/** Connects the import window with the server. */
export function Import({ onClose }: { onClose: () => void }) {
  const categories = useCategories()
  const importing = useImport()

  return (
    <ImportDialog
      categories={categories.data ?? []}
      result={importing.data ?? null}
      onImport={(file, categoryId) => importing.mutate({ file, categoryId })}
      onClose={onClose}
      isBusy={importing.isPending}
      errorMessage={(importing.error ?? categories.error)?.message ?? null}
    />
  )
}
