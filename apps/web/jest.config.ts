import type { Config } from 'jest';

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  moduleNameMapper: {
    '^@voxera/ui$': '<rootDir>/../../packages/ui/index.ts',
    '^@voxera/types$': '<rootDir>/../../packages/types/src/index.ts',
    '^@voxera/constants$': '<rootDir>/../../packages/constants/src/index.ts',
    '^@voxera/utils$': '<rootDir>/../../packages/utils/src/index.ts',
  },
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        tsconfig: {
          jsx: 'react-jsx',
        },
      },
    ],
  },
};

export default config;
