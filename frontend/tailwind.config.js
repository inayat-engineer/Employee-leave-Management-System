/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        surface: {
          DEFAULT: 'rgb(var(--color-surface) / <alpha-value>)',
          soft: 'rgb(var(--color-surface-soft) / <alpha-value>)',
        },
        border: 'rgb(var(--color-border) / <alpha-value>)',
        text: {
          DEFAULT: 'rgb(var(--color-text) / <alpha-value>)',
          muted: 'rgb(var(--color-text-muted) / <alpha-value>)',
        },
        accent: {
          DEFAULT: 'rgb(var(--color-accent) / <alpha-value>)',
          muted: 'rgb(var(--color-accent-muted) / <alpha-value>)',
        },
        gold: 'rgb(var(--color-gold) / <alpha-value>)',
      },
      boxShadow: {
        glow: '0 0 0 1px rgb(var(--color-accent) / 0.25), 0 18px 50px -20px rgb(var(--color-accent) / 0.6)',
        'glow-cyan': '0 0 0 1px rgb(var(--color-accent-muted) / 0.25), 0 18px 50px -20px rgb(var(--color-accent-muted) / 0.6)',
        deep: '0 30px 80px -40px rgba(0, 0, 0, 0.75), 0 10px 30px -20px rgba(0, 0, 0, 0.5)',
      },
      backgroundImage: {
        'radial-grid':
          'radial-gradient(circle at top left, rgb(var(--color-accent) / var(--gradient-strength)), transparent 40%), radial-gradient(circle at bottom right, rgb(var(--color-accent-muted) / var(--gradient-strength)), transparent 45%)',
        'brand-gradient': 'linear-gradient(135deg, rgb(var(--color-accent)), rgb(var(--color-accent-muted)))',
      },
      keyframes: {
        'pulse-ring': {
          '0%': { transform: 'scale(0.9)', opacity: '0.7' },
          '100%': { transform: 'scale(1.6)', opacity: '0' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
      },
      animation: {
        'pulse-ring': 'pulse-ring 2.2s cubic-bezier(0.2, 0.6, 0.4, 1) infinite',
        float: 'float 6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
