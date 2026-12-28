import { ServerUnavailableError } from '../../api/client'
import { t } from '../../language/language'

type Props = { error: Error }

/** Loading data failed: says whether the server is off or something else broke. */
export function ErrorMessage({ error }: Props) {
  if (error instanceof ServerUnavailableError) {
    return <p className="status">{t('The server is not responding. Is the computer with Orbit turned on?')}</p>
  }
  return <p className="status status--error">{t('Something went wrong. Refresh the page.')}</p>
}
