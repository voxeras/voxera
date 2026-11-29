/** Shared Tailwind preset for the admin and ops consoles. */
module.exports = {
  theme: {
    extend: {
      colors: {
        canvas: '#f6f7fb',
        ink: '#0f172a',
        card: '#ffffff',
        line: '#e2e8f0',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
    },
  },
};
