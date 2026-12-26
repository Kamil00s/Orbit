/** The sign of Orbit: a planet in the gap of its own orbit. The same shape is in favicon.svg. */
export function Logo() {
  return (
    <span className="logo">
      <svg className="logo__sign" viewBox="0 0 32 32" aria-hidden="true">
        {/* the ring is a circle drawn with one long dash; the gap is where the planet flies */}
        <circle
          className="logo__ring"
          cx="16"
          cy="16"
          r="11"
          pathLength="100"
          strokeDasharray="76 24"
          transform="rotate(-2 16 16)"
        />
        <circle className="logo__planet" cx="23.8" cy="8.2" r="4.6" />
      </svg>
      orbit
    </span>
  )
}
