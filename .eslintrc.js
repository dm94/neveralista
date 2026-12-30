module.exports = {
  root: true,
  extends: '@react-native',
  rules: {
    // `void fn()` como sentencia es válido; como expresión en arrow, no.
    'no-void': ['error', {allowAsStatement: true}],
    // Reglas relajadas: no fallar por warnings de estilo en CI.
    'prettier/prettier': 'off',
    'react-native/no-inline-styles': 'off',
  },
  ignorePatterns: [
    'node_modules/',
    'android/',
    'ios/',
    'web/dist/',
    'coverage/',
    '*.config.js',
    'babel.config.js',
    'metro.config.js',
    'jest.config.js',
  ],
};
