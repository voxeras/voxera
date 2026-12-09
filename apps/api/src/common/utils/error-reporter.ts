import { errorReporterFromEnv } from '@voxera/utils';
import { redactSensitiveData } from '@voxera/observability';

/** Sends unexpected API errors to the error tracker when SENTRY_DSN is set. */
export const errorReporter = errorReporterFromEnv('api', process.env, { redact: redactSensitiveData });
