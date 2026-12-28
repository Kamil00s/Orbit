import type { ImportResult } from '../../api/client'
import { t, translateMessage } from '../../language/language'

/** What was added, and what was not and why. */
export function ImportSummary({ result }: { result: ImportResult }) {
  return (
    <>
      <p>{t('Added:')} {result.added}</p>
      {result.already_there > 0 && (
        <p className="status">{t('Already in Orbit, left as they are:')} {result.already_there}</p>
      )}
      {result.split.length > 0 && (
        <p className="status">
          {t("Orbit can't repeat these the same way, so each time is a separate event, at most two years ahead:")} {result.split.join(', ')}
        </p>
      )}
      {result.skipped.length > 0 && (
        <>
          <p className="status status--error">{t('Not imported:')} {result.skipped.length}</p>
          <ul className="item-list">
            {result.skipped.map((event, index) => (
              // these events have no id, and the list never changes, so the index is safe here
              <li key={index}>
                {event.title}
                {event.day !== null && ` (${event.day})`}
                <span className="status"> · {translateMessage(event.reason)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
