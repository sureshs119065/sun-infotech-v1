// Fixed top-center brand pill (small glass). Pointer-events none so it never blocks looking around.
// The "VIRTUAL STORE" line is tablet / desktop only: no text under 12px on phones.
export default function StoreHeader({ name = 'Sun Infotech' }) {
  return (
    <header
      className="fixed left-1/2 -translate-x-1/2 z-30 pointer-events-none"
      style={{ top: 'max(env(safe-area-inset-top), 0.5rem)' }}
    >
      <div className="glass-pill flex h-11 items-center gap-2 pl-1.5 pr-4">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-ink" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#16A34A" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 16l7-7 7 7" />
          </svg>
        </span>
        <div className="text-left leading-none">
          <h1 className="whitespace-nowrap font-display text-base font-extrabold uppercase tracking-wide text-ink xs:text-lg">{name}</h1>
          <p className="mt-0.5 hidden text-[10px] font-semibold tracking-[0.32em] text-wood-dark md:block">VIRTUAL STORE</p>
        </div>
      </div>
    </header>
  )
}
