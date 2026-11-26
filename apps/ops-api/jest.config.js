/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  moduleNameMapper: {
    '^@voxera/db/models/(.*)$': '<rootDir>/../../packages/db/src/models/$1',
    '^@voxera/(.*)$': '<rootDir>/../../packages/$1/src',
  },
};
