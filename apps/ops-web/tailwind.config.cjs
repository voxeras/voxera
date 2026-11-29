module.exports = {
  presets: [require('../../packages/console-ui/tailwind-preset.cjs')],
  content: ['./index.html', './src/**/*.{ts,tsx}', '../../packages/console-ui/src/**/*.{ts,tsx}'],
};
