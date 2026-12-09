/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        offwhite: '#F5F3EF',
        beige: '#D9D3C7',
        wood: { DEFAULT: '#A67C52', dark: '#7A5833' },
        ink: '#111111',
        brand: { DEFAULT: '#16A34A', dark: '#137538' },
        shop: { bg: '#F1F3F2', line: '#E2E5E3' },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Barlow Condensed"', 'Impact', 'Inter', 'sans-serif'],
      },
      boxShadow: {
        glass: '0 8px 32px rgba(17,17,17,0.12), inset 0 1px 0 rgba(255,255,255,0.7)',
        soft: '0 2px 12px rgba(17,17,17,0.08)',
      },
      borderRadius: { pill: '9999px' },
      spacing: {
        'safe-top': 'env(safe-area-inset-top)',
        'safe-bottom': 'env(safe-area-inset-bottom)',
        'safe-left': 'env(safe-area-inset-left)',
        'safe-right': 'env(safe-area-inset-right)',
      },
      minHeight: { tap: '44px' },
      minWidth: { tap: '44px' },
      screens: { xs: '360px', sm: '430px', md: '768px', lg: '1024px', xl: '1280px' },
    },
  },
  future: { hoverOnlyWhenSupported: true }, // hover: styles apply on mouse devices only (no sticky hover on touch)
  plugins: [],
}
