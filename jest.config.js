/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src', '<rootDir>/tests'],
  testMatch: ['**/tests/**/*.test.ts', '**/src/**/*.test.ts'],
  clearMocks: true,
  // Los tests del dominio son TS puro, sin JSX ni código RN:
  // no hace falta transform RN ni mapear react-native a mocks aquí.
};
