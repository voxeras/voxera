/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  moduleNameMapper: {
    '^@voxera/db/models/(.*)$': '<rootDir>/../db/src/models/$1',
    '^@voxera/(.*)$': '<rootDir>/../$1/src',
  },
};
