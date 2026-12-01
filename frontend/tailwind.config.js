/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        f1: {
          black: '#0A0A0C',
          panel: '#121318',
          card: '#171921',
          border: '#262936',
          red: '#E10600',
          redHover: '#FF1E14',
          silver: '#9CA3AF',
          purple: '#A855F7',
          green: '#22C55E',
          yellow: '#EAB308',
        },
      },
      fontFamily: {
        f1: ['"Titillium Web"', 'system-ui', 'sans-serif'],
        display: ['"Orbitron"', '"Titillium Web"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
}
