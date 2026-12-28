import { useState, type FormEvent } from 'react'

import { Logo } from '../../components/ui/Logo'
import { t } from '../../language/language'

type Props = {
  onLogin: (username: string, password: string) => void
  isPending: boolean
  errorMessage: string | null
}

export function LoginForm({ onLogin, isPending, errorMessage }: Props) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    onLogin(username.trim(), password)
  }

  return (
    <main className="page page--narrow">
      <h1 className="page__title">
        <Logo />
      </h1>
      <form className="login-form" onSubmit={handleSubmit}>
        <input
          className="input"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          placeholder={t('Username')}
          aria-label={t('Username')}
          autoComplete="username"
          autoCapitalize="none" // a phone would start with a capital letter
          autoFocus
        />
        <input
          className="input"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder={t('Password')}
          aria-label={t('Password')}
          autoComplete="current-password"
        />
        <button className="button" type="submit" disabled={isPending}>
          {t('Log in')}
        </button>
        {errorMessage && <p className="status status--error">{errorMessage}</p>}
      </form>
    </main>
  )
}
