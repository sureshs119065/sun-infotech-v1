import { useRef } from 'react'
import Icon from './icons'

const ICON = { all: 'grid', laptops: 'laptop', mobiles: 'phone', accessories: 'headphones', services: 'tools' }

/* Round icon chips: All + the visible zones (labels come from the owner's zone labels).
   Phones only: from md the header's category strip does this job. Left / Right / Home / End move between chips. */
export default function CategoryRail({ tabs, active, onSelect }) {
  const list = useRef(null)
  const onKeyDown = (e) => {
    const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End']
    if (!keys.includes(e.key)) return
    const btns = [...list.current.querySelectorAll('button')]
    const i = btns.indexOf(document.activeElement)
    if (i < 0) return
    e.preventDefault()
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? btns.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + btns.length) % btns.length
    btns[next].focus()
  }
  return (
    <nav aria-label="Categories" className="bg-white md:hidden">
      <ul ref={list} onKeyDown={onKeyDown} className="no-scrollbar flex gap-2 overflow-x-auto px-3 py-3">
        {tabs.map((t) => {
          const on = active === t.id
          return (
            <li key={t.id} className="shrink-0">
              <button type="button" aria-pressed={on} onClick={() => onSelect(t.id)} className="flex w-[76px] flex-col items-center gap-1.5 rounded-lg py-1 hover:bg-shop-bg active:bg-shop-bg">
                <span className={`grid h-14 w-14 place-items-center rounded-full border ${on ? 'border-brand-dark bg-brand/15 text-brand-dark ring-2 ring-brand-dark' : 'border-shop-line bg-shop-bg text-ink'}`}>
                  <Icon name={ICON[t.id] || 'grid'} size={24} />
                </span>
                <span className={`line-clamp-2 w-full text-center text-[11px] capitalize leading-tight ${on ? 'font-bold text-brand-dark' : 'font-semibold text-ink'}`}>{t.id === 'all' ? t.label : String(t.label).toLowerCase()}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
