import type { Config } from 'jest';

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src', '<rootDir>/tests'],
  moduleNameMapper: {
    '^@voxera/types$': '<rootDir>/../../packages/types/src',
    '^@voxera/constants$': '<rootDir>/../../packages/constants/src',
    '^@voxera/utils$': '<rootDir>/../../packages/utils/src',
  },
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        tsconfig: '<rootDir>/tsconfig.json',
      },
    ],
  },
};

export default config;
