import { errorReporterFromEnv } from '@voxera/utils';

/** Sends unexpected ops-api errors to the error tracker when SENTRY_DSN is set. Request bodies are never sent. */
export const errorReporter = errorReporterFromEnv('ops-api', process.env);
