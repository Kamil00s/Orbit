import type { AgentKey } from '../../api/client'
import { shortDay, toTimeString } from '../../components/calendar/days'
import { Dialog } from '../../components/ui/Dialog'
import { t } from '../../language/language'
import { PERMISSIONS } from './permissions'

type Props = {
  agents: AgentKey[]
  isLoading: boolean
  errorMessage: string | null
  onOpen: (agent: AgentKey) => void
  onNew: () => void
  onClose: () => void
}

/** "Read, Add" */
function permissionsText(agent: AgentKey): string {
  const allowed = PERMISSIONS.filter(({ name }) => agent.permissions.includes(name))
  return allowed.map(({ label }) => label).join(', ')
}

function lastUsedText({ last_used_at }: AgentKey): string {
  if (last_used_at === null) return t('not used yet')
  const moment = new Date(last_used_at)
  return t('last used {when}', { when: `${shortDay(moment)}, ${toTimeString(moment)}` })
}

/** All AI agents that can get into my calendar. A click opens one. */
export function AgentList({ agents, isLoading, errorMessage, onOpen, onNew, onClose }: Props) {
  return (
    <Dialog title={t('AI agents')} onClose={onClose}>
      <p className="status">
        {t('Let AI agents use your calendar. Each has its own key, and you choose what it allows.')}
      </p>
      {isLoading && <div className="skeleton" />}
      {errorMessage && <p className="status status--error">{errorMessage}</p>}
      {!isLoading && errorMessage === null && agents.length === 0 && (
        <p className="status">{t('No agents yet.')}</p>
      )}
      <ul className="item-list">
        {agents.map((agent) => (
          <li key={agent.id}>
            <button className="agent__row" type="button" onClick={() => onOpen(agent)}>
              <span>{agent.name}</span>
              <span className="agent__details">
                {permissionsText(agent)} · {lastUsedText(agent)}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="dialog__actions">
        <button className="button" type="button" onClick={onNew}>
          {t('New agent')}
        </button>
        <button className="button button--quiet dialog__delete" type="button" onClick={onClose}>
          {t('Close')}
        </button>
      </div>
    </Dialog>
  )
}
