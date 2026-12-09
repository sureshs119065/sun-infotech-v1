import Icon from './icons'

/* items: [{ label, onClick? }]. The last item is the current page (plain text). */
export default function Breadcrumb({ items, className = '' }) {
  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className="flex flex-wrap items-center gap-x-1 text-sm text-ink/70">
        {items.map((it, i) => {
          const last = i === items.length - 1
          return (
            <li key={`${i}-${it.label}`} className="flex min-w-0 items-center gap-1">
              {i > 0 && <Icon name="chevron" size={12} className="shrink-0" />}
              {last || !it.onClick ? (
                <span aria-current={last ? 'page' : undefined} className="max-w-[32rem] truncate font-semibold text-ink">{it.label}</span>
              ) : (
                <button type="button" onClick={it.onClick} className="inline-flex min-h-tap items-center rounded px-1 capitalize hover:text-ink hover:underline">{it.label}</button>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
