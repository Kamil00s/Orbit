import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { isNotLoggedIn } from './api/client'
import { App } from './App'
import { ME_KEY } from './hooks/useSession'
import { LANGUAGE } from './language/language'
import '@fontsource-variable/geist' // the font is served by us, not by Google
import './styles/tokens.css'
import './styles/global.css'
import './styles/picker.css'
import './styles/calendar.css'
import './styles/layout.css'
import './styles/stats.css'
import './styles/phone.css' // last, because it changes the ones above

const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({
    // Any 401 (e.g. the session expired in the middle of using the app) -> ask /me again,
    // which also gives 401 -> App shows the login screen.
    onError: (error, query) => {
      const isMeQuery = query.queryKey[0] === ME_KEY[0] // skip /me itself, or it would loop
      if (isNotLoggedIn(error) && !isMeQuery) {
        queryClient.invalidateQueries({ queryKey: ME_KEY })
      }
    },
  }),
  defaultOptions: {
    queries: {
      // try once more on failure, but not on 401 — logging in won't happen by itself
      retry: (failureCount, error) => !isNotLoggedIn(error) && failureCount < 1,
    },
  },
})

document.documentElement.lang = LANGUAGE // for screen readers and the browser's translator

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
)
