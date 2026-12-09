import { safeHttpUrl } from '../../lib/safeUrl'

const link = 'inline-flex min-h-[44px] items-center text-left font-semibold underline-offset-2 hover:underline'

/* Footer: address, hours, call, directions, shop links and the 3D store link. One card on phones, columns from md. */
export default function ClassicFooter({ name, settings, tabs = [], can3d, onPickCat, onOpen3d, onChat, className = '' }) {
  const tel = String(settings?.phone || '').replace(/[^\d+]/g, '')
  const maps = safeHttpUrl(settings?.maps_url)
  return (
    <footer className={className}>
      <div className="mx-3 rounded-xl bg-white p-4 text-sm md:mx-6 md:p-6">
        <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2 md:grid-cols-4">
          <div>
            <p className="font-display text-2xl font-extrabold uppercase leading-none">{name}</p>
            <p className="mt-2 text-ink/80">Reserve online, pick up at the store. No payment on the website; the owner confirms every order on WhatsApp.</p>
          </div>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-ink/70">Visit us</h2>
            {settings?.address && <p className="mt-2 text-ink/80">{settings.address}</p>}
            {settings?.hours && <p className="text-ink/80">Open {settings.hours}</p>}
            {maps && <a className={link} href={maps} target="_blank" rel="noopener noreferrer">Directions<span className="sr-only"> (opens in a new tab)</span></a>}
            {!settings?.address && !settings?.hours && !maps && <p className="mt-2 text-ink/70">Store details coming soon.</p>}
          </div>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-ink/70">Contact</h2>
            <div className="mt-1 flex flex-col items-start">
              {tel && <a className={link} href={`tel:${tel}`}>Call {settings.phone}</a>}
              <button type="button" className={link} onClick={onChat}>Chat on WhatsApp</button>
            </div>
          </div>
          <nav aria-label="Footer">
            <h2 className="text-xs font-bold uppercase tracking-wider text-ink/70">Shop</h2>
            <ul className="mt-1 flex flex-col items-start">
              {tabs.map((t) => (
                <li key={t.id}><button type="button" className={`${link} capitalize`} onClick={() => onPickCat(t.id)}>{t.id === 'all' ? t.label : String(t.label).toLowerCase()}</button></li>
              ))}
              {can3d && <li><button type="button" className={link} onClick={onOpen3d}>Open the 3D store</button></li>}
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  )
}
