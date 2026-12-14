/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#202321', charcoal: '#303632', gold: '#C5A46D', softgold: '#E7D8B9', ivory: '#F6F4EF', stone: '#898B84', ink: '#252A27',
        line: '#E4DFD3',
        danger: '#A23B3B', warn: '#B87333', success: '#4F7F5E', info: '#4F7791',
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'], display: ['Manrope', 'Inter', 'sans-serif'] },
      borderRadius: { DEFAULT: '6px', md: '6px', lg: '8px' },
      boxShadow: { card: '0 1px 2px rgba(32,35,33,0.05)', pop: '0 8px 24px rgba(32,35,33,0.14)' },
    },
  },
  plugins: [],
};
