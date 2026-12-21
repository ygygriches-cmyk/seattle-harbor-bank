import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#eef4fb',
          100: '#d8e6f7',
          200: '#b3cdec',
          300: '#82aadf',
          400: '#4f80cc',
          500: '#275fae',
          600: '#1b4b8f',
          700: '#143c75',
          800: '#0f2d59',
          900: '#0a2242',
          950: '#06162c',
        },
        gold: {
          50: '#fcf9f0',
          100: '#f6edd3',
          200: '#ead59b',
          300: '#dcb965',
          400: '#cba347',
          500: '#b88b2f',
          600: '#9d7124',
          700: '#7d591e',
          800: '#5c4018',
        },
      },
      fontFamily: {
        sans: ['Manrope', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        serif: ['"Playfair Display"', 'Georgia', 'Cambria', 'serif'],
      },
      boxShadow: {
        soft: '0 18px 50px -22px rgba(6, 22, 44, 0.16)',
        card: '0 10px 30px -14px rgba(10, 34, 66, 0.14)',
        gold: '0 18px 40px -20px rgba(184, 139, 47, 0.35)',
      },
      backgroundImage: {
        'gold-gradient': 'linear-gradient(135deg, #e8cf8a 0%, #b88b2f 48%, #f1dfa7 100%)',
        'navy-gradient': 'linear-gradient(135deg, #0f376d 0%, #0a2242 52%, #06162c 100%)',
      },
      transitionDuration: {
        400: '400ms',
      },
    },
  },
  plugins: [],
};

export default config;
