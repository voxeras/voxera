module.exports = {
  extends: [
    './base.js',
    'plugin:react/recommended',
    'plugin:react-hooks/recommended',
    'plugin:jsx-a11y/recommended'
  ],
  env: {
    browser: true
  },
  settings: {
    react: {
      version: 'detect'
    }
  }
};
