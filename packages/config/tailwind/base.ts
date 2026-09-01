import type { Config } from 'tailwindcss';

export const baseConfig: Config = {
  darkMode: 'class',
  content: [],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#eef2ff',
          100: '#e0e7ff',
          500: '#6366f1',
          600: '#4f46e5',
          900: '#312e81',
        },
        secondary: {
          500: '#64748b',
          900: '#0f172a',
        },
        accent: {
          500: '#8b5cf6',
        },
        success: {
          500: '#10b981',
        },
        warning: {
          500: '#f59e0b',
        },
        error: {
          500: '#f43f5e',
        },
        neutral: {
          500: '#6b7280',
        },
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
      },
      borderRadius: {
        DEFAULT: '0.375rem',
        md: '0.375rem',
        lg: '0.5rem',
        xl: '0.75rem',
      },
    },
  },
  plugins: [],
};
