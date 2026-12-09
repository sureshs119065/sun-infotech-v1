import { useState } from 'react'
import { Modal } from '../owner/ui'
import Icon from './icons'

const CAT_ICON = { all: 'grid', laptops: 'laptop', mobiles: 'phone', accessories: 'headphones', services: 'tools' }

/* Mobile-only bottom navigation: Home, Categories (sheet), Cart, Services, WhatsApp. Hidden from md up
   and not rendered on the product page (the sticky buy bar replaces it). */
export default function BottomNav({ tabs, cat, home, cartCount, servicesLabel = 'Services', showServices = true, onHome, onPickCat, onServices, onCart, onChat }) {
  const [sheet, setSheet] = useState(false)
  const catActive = !home && cat !== 'all' && cat !== 'services'
  const item = (key, icon, label, on, onClick, badge = 0, aria) => (
    <li key={key} className="min-w-0 flex-1">
      <button
        type="button"
        onClick={onClick}
        aria-current={on ? 'page' : undefined}
        aria-label={aria}
        className={`relative flex min-h-[56px] w-full flex-col items-center justify-center gap-0.5 px-1 text-[11px] leading-tight active:bg-shop-bg ${on ? 'font-bold text-brand-dark' : 'font-semibold text-ink/70'}`}
      >
        <span className="relative">
          <Icon name={icon} size={22} />
          {badge > 0 && <span className="absolute -right-2.5 -top-1.5 grid h-[16px] min-w-[16px] place-items-center rounded-full bg-brand-dark px-1 text-[10px] font-bold leading-none text-white">{badge > 99 ? '99+' : badge}</span>}
        </span>
        <span className="max-w-full truncate">{label}</span>
      </button>
    </li>
  )
  return (
    <>
      <nav aria-label="Quick navigation" className="fixed inset-x-0 bottom-0 z-40 border-t border-shop-line bg-white md:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <ul className="mx-auto flex max-w-xl">
          {item('home', 'home', 'Home', home && cat === 'all', onHome)}
          {item('cats', 'grid', 'Categories', catActive, () => setSheet(true))}
          {item('cart', 'cart', 'Cart', false, onCart, cartCount, cartCount ? `Cart, ${cartCount} item${cartCount > 1 ? 's' : ''}` : 'Cart, empty')}
          {showServices && item('svc', 'tools', servicesLabel, cat === 'services', onServices)}
          {item('wa', 'chat', 'WhatsApp', false, onChat, 0, 'Chat on WhatsApp')}
        </ul>
      </nav>
      <Modal open={sheet} onClose={() => setSheet(false)} title="Categories">
        <ul className="overflow-hidden rounded-xl bg-white shadow-soft">
          {tabs.map((t) => (
            <li key={t.id}>
              <button type="button" onClick={() => { setSheet(false); onPickCat(t.id) }} className="flex min-h-[56px] w-full items-center gap-3 border-b border-shop-line px-4 text-left text-sm font-semibold capitalize last:border-0 active:bg-shop-bg">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-shop-bg"><Icon name={CAT_ICON[t.id] || 'grid'} size={20} /></span>
                <span className="flex-1">{t.id === 'all' ? t.label : String(t.label).toLowerCase()}</span>
                <Icon name="chevron" size={16} className="text-ink/50" />
              </button>
            </li>
          ))}
        </ul>
      </Modal>
    </>
  )
}
