/** The big + next to quick add: opens the window with all the fields. */
export function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button className="button add-button" type="button" aria-label={label} title={label} onClick={onClick}>
      +
    </button>
  )
}
