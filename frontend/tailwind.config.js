/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        midnight:  '#0B0B0F',
        obsidian:  '#111117',
        card:      '#16161E',
        'neon-pink':   '#FF2A85',
        'toxic-cyan':  '#00F2FE',
        'nganya-violet':'#8A2BE2',
        'warn-amber':  '#FF9F0A',
      },
      fontFamily: {
        display: ['Syne', 'sans-serif'],
        body:    ['DM Sans', 'sans-serif'],
      },
      boxShadow: {
        'neon-pink':   '0 0 20px rgba(255,42,133,0.45)',
        'neon-cyan':   '0 0 20px rgba(0,242,254,0.40)',
        'neon-violet': '0 0 20px rgba(138,43,226,0.50)',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4,0,0.6,1) infinite',
      },
    },
  },
  plugins: [],
};
