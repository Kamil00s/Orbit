import { ServerUnavailableError } from '../../api/client'

type Props = { error: Error }

/** Loading data failed: says whether the server is off or something else broke. */
export function ErrorMessage({ error }: Props) {
  if (error instanceof ServerUnavailableError) {
    return <p className="status">Serwer nie odpowiada. Czy komputer z Orbit jest włączony?</p>
  }
  return <p className="status status--error">Coś poszło nie tak. Odśwież stronę.</p>
}
