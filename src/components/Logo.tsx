export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`brand-lockup${compact ? ' brand-lockup-compact' : ''}`} aria-label="Kore">
      <span className="brand-mark"><span /></span>
      {!compact && <span className="brand-word">kore<span>.</span></span>}
    </div>
  )
}
