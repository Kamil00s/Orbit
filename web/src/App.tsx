import { t } from './language/language'
import { isNotLoggedIn } from './api/client'
import { ErrorMessage } from './components/ui/ErrorMessage'
import { LoginForm } from './features/auth/LoginForm'
import { AppShell } from './features/layout/AppShell'
import { useLogin, useMe } from './hooks/useSession'

/** Decides what to show: login screen or the app. The answer comes from GET /api/auth/me. */
export function App() {
  const me = useMe()
  const login = useLogin()

  if (me.isPending) {
    return <p className="status page">{t('Loading…')}</p>
  }
  if (isNotLoggedIn(me.error)) {
    return (
      <LoginForm
        onLogin={(username, password) => login.mutate({ username, password })}
        isPending={login.isPending}
        errorMessage={login.error?.message ?? null}
      />
    )
  }
  if (me.isError) {
    return (
      <main className="page">
        <ErrorMessage error={me.error} />
      </main>
    )
  }
  return <AppShell />
}
