import { useState } from 'react'

import type { AgentKey, AgentKeyWrite } from '../../api/client'
import {
  useAgentKeys,
  useCreateAgentKey,
  useDeleteAgentKey,
  useUpdateAgentKey,
} from '../../hooks/useAgentKeys'
import { t } from '../../language/language'
import { AgentForm } from './AgentForm'
import { AgentList } from './AgentList'
import { NewKey } from './NewKey'

const NEW_AGENT: AgentKeyWrite = { name: '', permissions: ['read', 'add'] } // the careful choice

/** Connects the windows of AI agents with the server: the list, then one agent or a new key. */
export function Agents({ onClose }: { onClose: () => void }) {
  const [opened, setOpened] = useState<AgentKey | 'new' | null>(null) // null = the list
  const keys = useAgentKeys()
  const create = useCreateAgentKey()
  const update = useUpdateAgentKey()
  const remove = useDeleteAgentKey()
  const backToList = () => setOpened(null)

  if (create.data !== undefined) {
    return (
      <NewKey
        newKey={create.data.key}
        guideAddress={new URL('/api/agent-guide', window.location.origin).href}
        onClose={() => {
          create.reset() // forgets the key
          backToList()
        }}
      />
    )
  }
  if (opened === 'new') {
    return (
      <AgentForm
        title={t('New agent')}
        initialForm={NEW_AGENT}
        onSave={(data) => create.mutate(data)}
        onClose={backToList}
        isSaving={create.isPending}
        errorMessage={create.error?.message ?? null}
      />
    )
  }
  if (opened !== null) {
    return (
      <AgentForm
        title={t('Edit agent')}
        initialForm={{ name: opened.name, permissions: opened.permissions }}
        onSave={(data) => update.mutate({ id: opened.id, data }, { onSuccess: backToList })}
        onDelete={() => remove.mutate(opened.id, { onSuccess: backToList })}
        onClose={backToList}
        isSaving={update.isPending || remove.isPending}
        errorMessage={(update.error ?? remove.error)?.message ?? null}
      />
    )
  }
  return (
    <AgentList
      agents={keys.data ?? []}
      isLoading={keys.isPending}
      errorMessage={keys.error?.message ?? null}
      onOpen={setOpened}
      onNew={() => setOpened('new')}
      onClose={onClose}
    />
  )
}
