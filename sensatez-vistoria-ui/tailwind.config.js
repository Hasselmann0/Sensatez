/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./src/**/*.{html,ts}'],
  theme: {
    extend: {
      colors: {
        dark: {
          bg: '#0D0D10',
          card: '#151519',
          elevated: '#1C1C22',
          border: '#262630',
          text: '#F4F4F5',
          muted: '#A1A1AA'
        },
        brand: {
          gold: '#D4A872',
          'gold-dark': '#B8864B',
          bronze: '#5C3A21'
        },
        status: {
          bom: '#10B981',
          regular: '#F59E0B',
          ruim: '#EF4444',
          na: '#71717A',
          untested: '#64748B'
        },
        sensatez: {
          gold: '#D4A872',
          'gold-dark': '#B8864B',
          bronze: '#5C3A21',
          'dark-bg': '#0D0D10',
          'dark-surface': '#151519',
          'dark-card': '#1C1C22',
          'dark-border': '#262630'
        }
      },
      fontFamily: {
        sans: ['Inter', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif']
      }
    }
  },
  plugins: []
};
