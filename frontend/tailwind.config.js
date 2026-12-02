/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          navy: '#1B2A4A',
          'navy-dark': '#121D33',
          'navy-light': '#2A3F6C',
          charcoal: '#1E1E1E',
          'charcoal-light': '#333333',
          offwhite: '#F8F7F4',
          'offwhite-card': '#FFFFFF',
          'offwhite-muted': '#F1EFE9',
          terracotta: '#D96B27',
          'terracotta-dark': '#BA5518',
          'terracotta-light': '#E98040',
          forest: '#2E7D32',
          border: '#E5E2D9'
        }
      },
      fontFamily: {
        bangla: ['"Hind Siliguri"', 'sans-serif'],
        sans: ['Inter', '"Hind Siliguri"', 'sans-serif'],
        display: ['Outfit', 'Inter', '"Hind Siliguri"', 'sans-serif']
      },
      boxShadow: {
        'subtle': '0 2px 8px -2px rgba(27, 42, 74, 0.05), 0 1px 4px -1px rgba(27, 42, 74, 0.03)',
        'card': '0 8px 24px -4px rgba(27, 42, 74, 0.08), 0 2px 6px -1px rgba(27, 42, 74, 0.04)',
        'modal': '0 24px 48px -12px rgba(27, 42, 74, 0.25)'
      }
    },
  },
  plugins: [],
}
