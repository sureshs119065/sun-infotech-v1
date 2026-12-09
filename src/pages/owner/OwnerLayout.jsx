import { NavLink, Outlet } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import useStoreData from '../../hooks/useStoreData'
import Toaster from '../../components/Toaster'
import InstallBanner from '../../components/owner/InstallBanner'

/* Owner shell: sidebar on desktop (>= 768px), bottom tab bar on phones. The page is protected by
   OwnerGuard (App.jsx). Live data (useStoreData) is shared with every tab through Outlet context. */

const Svg = ({ children }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
)

const TABS = [
  { to: '/owner', label: 'Dashboard', end: true, icon: <Svg><rect x="3" y="3" width="7.5" height="9" rx="1.5" /><rect x="13.5" y="3" width="7.5" height="5" rx="1.5" /><rect x="13.5" y="11" width="7.5" height="10" rx="1.5" /><rect x="3" y="15" width="7.5" height="6" rx="1.5" /></Svg> },
  { to: '/owner/products', label: 'Products', icon: <Svg><path d="M21 8l-9-5-9 5 9 5 9-5z" /><path d="M3 8v8l9 5 9-5V8" /><path d="M12 13v8" /></Svg> },
  { to: '/owner/services', label: 'Services', icon: <Svg><path d="M14.5 6.5a4 4 0 00-5 5L4 17l3 3 5.5-5.5a4 4 0 005-5l-2.5 2.5-2-.5-.5-2z" /></Svg> },
  { to: '/owner/offers', label: 'Offers', icon: <Svg><path d="M20.6 13.4l-7.2 7.2a2 2 0 01-2.8 0L3 13V3h10l7.6 7.6a2 2 0 010 2.8z" /><circle cx="7.5" cy="7.5" r="1.3" /></Svg> },
  { to: '/owner/home', label: 'Home page', icon: <Svg><path d="M3 10.5L12 4l9 6.5V20H3z" /><path d="M9.5 20v-6h5v6" /></Svg> },
]

export default function OwnerLayout() {
  const session = useAuthStore((s) => s.session)
  const logout = useAuthStore((s) => s.logout)
  const data = useStoreData()
  const email = session?.user?.email || ''
  const name = data.settings?.store_name || 'Sun Infotech'

  const LogoutBtn = ({ className = '' }) => (
    <button type="button" onClick={logout} className={`min-h-tap rounded-pill bg-ink px-4 text-sm font-semibold text-white active:bg-ink/85 ${className}`}>
      Log out
    </button>
  )

  return (
    <div className="flex h-screen-dvh flex-col bg-offwhite text-ink md:flex-row">
      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-ink/10 bg-white/60 p-4 md:flex">
        <p className="font-display text-2xl font-extrabold tracking-wide">{name}</p>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-wood-dark">Owner panel</p>
        <nav aria-label="Owner navigation" className="mt-6 flex flex-col gap-1">
          {TABS.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.end}
              className={({ isActive }) =>
                `flex min-h-tap items-center gap-3 rounded-xl px-3 text-sm font-semibold ${isActive ? 'bg-ink text-white' : 'text-ink/75 hover:bg-ink/5'}`
              }
            >
              {t.icon}
              {t.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto space-y-2">
          <a href="/" target="_blank" rel="noopener noreferrer" className="flex min-h-tap items-center rounded-xl px-3 text-sm font-semibold text-ink/70 hover:bg-ink/5">
            View store ↗
          </a>
          <p className="truncate px-3 text-xs text-ink/70" title={email}>{email}</p>
          <LogoutBtn className="w-full" />
        </div>
      </aside>

      {/* Phone top bar */}
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-ink/10 bg-white/70 px-4 pb-2 pt-safe backdrop-blur md:hidden">
        <div className="min-w-0">
          <p className="truncate font-display text-xl font-extrabold leading-none">{name}</p>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-wood-dark">Owner panel</p>
        </div>
        <div className="flex items-center gap-1.5">
          <a href="/" target="_blank" rel="noopener noreferrer" className="tap rounded-pill px-3 text-sm font-semibold text-ink/70">Store ↗</a>
          <LogoutBtn />
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <Outlet context={data} />
      </main>
      <Toaster />
      <InstallBanner />

      {/* Phone bottom tab bar (thumb zone) */}
      <nav
        aria-label="Owner navigation"
        className="shrink-0 border-t border-ink/10 bg-white/90 backdrop-blur md:hidden"
        style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 0.25rem)' }}
      >
        <ul className="grid grid-cols-5">
          {TABS.map((t) => (
            <li key={t.to}>
              <NavLink
                to={t.to}
                end={t.end}
                className={({ isActive }) =>
                  `flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[10px] xs:text-[11px] font-semibold ${isActive ? 'text-brand-dark' : 'text-ink/70'}`
                }
              >
                {t.icon}
                {t.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
