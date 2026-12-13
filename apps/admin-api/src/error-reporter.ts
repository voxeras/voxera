import { errorReporterFromEnv } from '@voxera/utils';

/** Sends unexpected admin-api errors to the error tracker when SENTRY_DSN is set. Request bodies are never sent. */
export const errorReporter = errorReporterFromEnv('admin-api', process.env);
