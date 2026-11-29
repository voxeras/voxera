import { internalWorkerSecret } from '../src/shared/internal-api';
import { encryptionServiceFromEnv } from '../src/processors/social/refresh-credentials.processor';

describe('worker secrets have no production fallbacks', () => {
  it('uses the configured internal secret', () => {
    expect(internalWorkerSecret({ INTERNAL_WORKER_SECRET: 'real', NODE_ENV: 'production' } as NodeJS.ProcessEnv)).toBe('real');
  });
  it('refuses the development secret in production', () => {
    expect(() => internalWorkerSecret({ NODE_ENV: 'production' } as NodeJS.ProcessEnv)).toThrow(/required in production/);
  });
  it('allows the development secret locally', () => {
    expect(internalWorkerSecret({ NODE_ENV: 'development' } as NodeJS.ProcessEnv)).toBe('dev-internal-worker-secret');
  });
  it('refuses to build a credential cipher without ENCRYPTION_KEYS', () => {
    expect(() => encryptionServiceFromEnv({} as NodeJS.ProcessEnv)).toThrow(/ENCRYPTION_KEYS is required/);
    expect(() => encryptionServiceFromEnv({ ENCRYPTION_KEYS: 'not-json' } as NodeJS.ProcessEnv)).toThrow(/must be JSON/);
  });
  it('encrypts with the configured key', () => {
    const svc = encryptionServiceFromEnv({ ENCRYPTION_KEYS: JSON.stringify({ '1': 'ab'.repeat(32) }) } as NodeJS.ProcessEnv);
    expect(svc.decrypt(svc.encrypt('token'))).toBe('token');
  });
});
