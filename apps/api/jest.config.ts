/** @type {import('ts-jest').JestConfigWithTsJest} */
export default {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src', '<rootDir>/tests'],
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/tests/setup/'],
  setupFilesAfterEnv: ['<rootDir>/tests/setup/entitlements.ts'],
  testTimeout: 10000,
  moduleNameMapper: {
    '^@voxera/db/models/(.*)$': '<rootDir>/../../packages/db/src/models/$1',
    '^@voxera/(.*)$': '<rootDir>/../../packages/$1/src'
  }
};
