/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Public Sans"', 'system-ui', 'sans-serif'],
        serif: ['Literata', 'Georgia', 'serif'],
        landing: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        ink: { 950: '#0E1822', 900: '#14202B', 700: '#2C3A47', 600: '#445463', 500: '#5B6B7A', 400: '#7F8D9A', 300: '#A8B3BD', 200: '#D5DCE2', 100: '#E8EDF1', 50: '#F3F6F8' },
        brand: { DEFAULT: '#0B6E6E', 700: '#085659', 600: '#0B6E6E', 100: '#C5E3E3', 50: '#E7F3F3' },
        weak: { DEFAULT: '#C0392B', 50: '#FBECEA', 700: '#962B20' },
        medium: { DEFAULT: '#B9791A', 50: '#FBF1DE', 700: '#8A5A12' },
        strong: { DEFAULT: '#2A8A57', 50: '#E5F4EC', 700: '#1D6B41' },
      },
    },
  },
  plugins: [],
};
