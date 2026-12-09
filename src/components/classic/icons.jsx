const PATHS = {
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM21 21l-4.5-4.5',
  back: 'M15 5l-7 7 7 7',
  close: 'M6 6l12 12M18 6L6 18',
  heart: 'M12 20s-7-4.4-9-9a5 5 0 019-3 5 5 0 019 3c-2 4.6-9 9-9 9z',
  cart: 'M7.6 20a1.4 1.4 0 102.8 0 1.4 1.4 0 10-2.8 0zM16.6 20a1.4 1.4 0 102.8 0 1.4 1.4 0 10-2.8 0zM2.5 3.5h3l2.4 11.2h10.2l2-8H6.4',
  sort: 'M7 4v16M7 20l-3-3M7 20l3-3M17 20V4M17 4l-3 3M17 4l3 3',
  filter: 'M4 6h16M7 12h10M10 18h4',
  laptop: 'M5 6h14v9H5zM2.5 19h19',
  desktop: 'M3 4h18v12H3zM8 20h8M12 16v4',
  phone: 'M8 3h8a1 1 0 011 1v16a1 1 0 01-1 1H8a1 1 0 01-1-1V4a1 1 0 011-1zM11 18h2',
  headphones: 'M4 14v-2a8 8 0 0116 0v2M4 14h3v5H4zM17 14h3v5h-3z',
  tools: 'M4 20l7-7M14 4l6 6-3 3-6-6 3-3z',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  pin: 'M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11zM10 10a2 2 0 104 0 2 2 0 10-4 0z',
  chat: 'M4 5h16v11H10l-4 4v-4H4z',
  clock: 'M12 7v5l3 2M3 12a9 9 0 1018 0 9 9 0 10-18 0z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  chevron: 'M9 5l7 7-7 7',
  home: 'M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-5h4v5',
  share: 'M12 15V3M8 7l4-4 4 4M5 12v8h14v-8',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  zoom: 'M11 4a7 7 0 100 14 7 7 0 000-14zM21 21l-4.5-4.5M8 11h6M11 8v6',
  truck: 'M3 6h11v10H3zM14 9h4l3 3v4h-7M7 18.5a1.5 1.5 0 100 .01M17 18.5a1.5 1.5 0 100 .01',
}

export default function Icon({ name, size = 20, sw = 2, fill = 'none', className = '' }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill={fill} stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className={className}>
      <path d={PATHS[name] || PATHS.grid} />
    </svg>
  )
}

export const categoryIcon = (c) => ({ laptop: 'laptop', desktop: 'desktop', phone: 'phone', accessory: 'headphones' }[c] || 'grid')
