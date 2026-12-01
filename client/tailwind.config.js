/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#102A43',
          dark: '#0b2033',
          light: '#1f4e79',
        },
        brand: {
          DEFAULT: '#FF8A34',
          dark: '#ff6a00',
          soft: '#fff3e6',
        },
        body: '#334E68',
        surface: '#F4F6F9',
      },
      fontFamily: {
        sans: ['Poppins', 'sans-serif'],
        serif: ['Playfair Display', 'serif'],
      },
      borderRadius: {
        card: '16px',
      },
    },
  },
  plugins: [],
};
