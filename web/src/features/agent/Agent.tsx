import { useAgentKey, useRenewAgentKey, useTurnOffAgentKey } from '../../hooks/useAgentKey'
import { AgentDialog } from './AgentDialog'

/** Connects the window with the agent's key with the server. */
export function Agent({ onClose }: { onClose: () => void }) {
  const agentKey = useAgentKey()
  const renew = useRenewAgentKey()
  const turnOff = useTurnOffAgentKey()
  const error = agentKey.error ?? renew.error ?? turnOff.error

  return (
    <AgentDialog
      isOn={agentKey.data?.is_on ?? false}
      newKey={renew.data?.key ?? null}
      guideAddress={new URL('/api/agent-guide', window.location.origin).href}
      onRenew={() => renew.mutate()}
      // reset: forgets the key on the screen, because it doesn't work anymore
      onTurnOff={() => turnOff.mutate(undefined, { onSuccess: () => renew.reset() })}
      onClose={onClose}
      isBusy={agentKey.isPending || renew.isPending || turnOff.isPending}
      errorMessage={error?.message ?? null}
    />
  )
}
