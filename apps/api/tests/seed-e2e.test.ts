import { assertE2eSeedAllowed } from '../src/scripts/seed-e2e';

describe('E2E seed guard', () => {
  const ok = { E2E_SEED_ALLOWED: 'true', MONGODB_URI: 'mongodb://localhost:27017/voxera_e2e', E2E_EMAIL: 'e2e@voxera.test', E2E_PASSWORD: 'x' } as NodeJS.ProcessEnv;

  it('runs only when allowed, against a local database, with a test account', () => {
    expect(() => assertE2eSeedAllowed(ok)).not.toThrow();
    expect(() => assertE2eSeedAllowed({ ...ok, E2E_SEED_ALLOWED: undefined })).toThrow(/E2E_SEED_ALLOWED/);
    expect(() => assertE2eSeedAllowed({ ...ok, MONGODB_URI: 'mongodb+srv://prod.abc.mongodb.net/voxera' })).toThrow(/not local/);
    expect(() => assertE2eSeedAllowed({ ...ok, NODE_ENV: 'production' })).toThrow(/production/);
    expect(() => assertE2eSeedAllowed({ ...ok, E2E_PASSWORD: undefined })).toThrow(/E2E_PASSWORD/);
  });
});
