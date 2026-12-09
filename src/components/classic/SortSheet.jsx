import { Modal } from '../owner/ui'
import { SORTS } from '../../lib/filters'
import Icon from './icons'

export default function SortSheet({ open, onClose, value, onChange }) {
  return (
    <Modal open={open} onClose={onClose} title="Sort by">
      <div role="radiogroup" aria-label="Sort by" className="overflow-hidden rounded-xl bg-white shadow-soft">
        {SORTS.map((s) => {
          const on = s.id === value
          return (
            <button key={s.id} type="button" role="radio" aria-checked={on} onClick={() => { onChange(s.id); onClose() }} className="flex min-h-[52px] w-full items-center justify-between gap-3 border-b border-shop-line px-4 text-left text-sm last:border-0 active:bg-shop-bg">
              <span className={on ? 'font-bold' : 'font-medium'}>{s.label}</span>
              {on && <Icon name="check" size={18} className="text-brand-dark" />}
            </button>
          )
        })}
      </div>
    </Modal>
  )
}
