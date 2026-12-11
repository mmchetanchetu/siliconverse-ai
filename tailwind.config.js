/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          900: '#020617',
          800: '#0f172a',
          700: '#1e293b',
        },
        blue: {
          500: '#38bdf8',
          600: '#0ea5e9',
        },
        green: {
          400: '#4ade80',
          500: '#22c55e',
        },
        silicon: {
          100: '#f0f9ff',
          900: '#0c4a6e',
        },
      },
      backgroundImage: {
        'silicon-mesh': 'radial-gradient(circle at 50% 50%, rgba(56,189,248,0.15), transparent 70%)',
        'circuit-trace': 'linear-gradient(90deg, rgba(14,165,233,0.08) 1px, transparent 1px)',
        'gradient-electric': 'linear-gradient(135deg, #38bdf8 0%, #22c55e 100%)',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'fade-in': 'fadeIn 0.5s ease-out forwards',
        'slide-up': 'slideUp 0.5s ease-out forwards',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(20px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'sans-serif'],
        mono: ['var(--font-jetbrains-mono)', 'monospace'],
      },
    },
  },
  plugins: [],
};
