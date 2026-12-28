import { useMutation, useQueryClient } from '@tanstack/react-query'

import { importFile } from '../api/client'
import { CATEGORIES_KEY } from './useCategories'
import { ITEMS_KEY } from './useItems'

/** Sends an .ics file. The browser reads it, so the server gets ordinary text. */
export function useImport() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ file, categoryId }: { file: File; categoryId: number | null }) =>
      importFile(await file.text(), categoryId),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ITEMS_KEY }),
        queryClient.invalidateQueries({ queryKey: CATEGORIES_KEY }), // the file can bring new ones
      ]),
  })
}
