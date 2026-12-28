import { Dialog } from '../../components/ui/Dialog'
import { t } from '../../language/language'

type Props = {
  link: URL | null // null = turned off
  onRenew: () => void
  onTurnOff: () => void
  onImport: () => void
  onClose: () => void
  isBusy: boolean
  errorMessage: string | null
}

const ONLY_THIS_COMPUTER = ['localhost', '127.0.0.1']

/** The secret link that shows my calendar in Apple Calendar or another app. */
export function FeedDialog({
  link,
  onRenew,
  onTurnOff,
  onImport,
  onClose,
  isBusy,
  errorMessage,
}: Props) {
  return (
    <Dialog title={t('Calendar apps')} onClose={onClose}>
      <p className="status">
        {t('See your Orbit calendar in Apple Calendar or another app. It is read-only there: events, and open tasks with a date.')}
      </p>
      {link !== null && (
        <>
          <input
            className="input feed__link"
            value={link.href}
            readOnly
            onFocus={(event) => event.target.select()} // a click selects all, ready to copy
            aria-label={t('Calendar link')}
          />
          {/* webcal: = "subscribe to this calendar"; on a Mac and iPhone it opens Calendar */}
          <a className="button feed__open" href={`webcal://${link.host}${link.pathname}`}>
            {t('Open in Calendar')}
          </a>
          <p className="status">{t('Anyone with this link can read your calendar, so keep it secret.')}</p>
          {ONLY_THIS_COMPUTER.includes(link.hostname) && (
            <p className="status status--error">
              {t('This address works only on this computer. A phone can’t open it yet.')}
            </p>
          )}
        </>
      )}
      {errorMessage && <p className="status status--error">{errorMessage}</p>}
      <p className="status">
        {t('Moving to Orbit from another calendar?')}{' '}
        <button className="button button--outline" type="button" onClick={onImport}>
          {t('Import a file')}
        </button>
      </p>
      <p className="status">
        {t('Everything you have in Orbit, as one file:')}{' '}
        <a className="button button--outline" href="/api/export" download>
          {t('Download my data')}
        </a>
      </p>
      <div className="dialog__actions">
        {link === null ? (
          <button className="button" type="button" onClick={onRenew} disabled={isBusy}>
            {t('Create link')}
          </button>
        ) : (
          <>
            <button
              className="button button--quiet"
              type="button"
              onClick={onRenew}
              disabled={isBusy}
              title={t('The old link stops working')}
            >
              {t('New link')}
            </button>
            <button
              className="button button--quiet"
              type="button"
              onClick={onTurnOff}
              disabled={isBusy}
            >
              {t('Turn off')}
            </button>
          </>
        )}
        <button className="button button--quiet dialog__delete" type="button" onClick={onClose}>
          {t('Close')}
        </button>
      </div>
    </Dialog>
  )
}
