import { Router } from 'express';
import { publishingController } from './publishing.controller';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { validate } from '../../common/middleware/validate';
import {
  publicationIdParamSchema,
  schedulePublicationSchema,
  reschedulePublicationSchema,
  cancelPublicationSchema,
  retryPublicationSchema,
  publicationCalendarQuerySchema,
  importScheduleSchema,
} from '@voxera/validation';

export const publishingRouter: Router = Router();

publishingRouter.use(authenticate, resolveTenantContext);

// Calendar View
publishingRouter.get(
  '/calendar',
  requirePermission('publications:read'),
  validate(publicationCalendarQuerySchema, 'query'),
  publishingController.getCalendar.bind(publishingController)
);

publishingRouter.post(
  '/import',
  requirePermission('publications:schedule'),
  validate(importScheduleSchema, 'body'),
  publishingController.importSchedule.bind(publishingController)
);

// Immediate Publish
publishingRouter.post(
  '/:publicationId/publish',
  requirePermission('publications:publish'),
  validate(publicationIdParamSchema, 'params'),
  publishingController.publishImmediately.bind(publishingController)
);

// Schedule
publishingRouter.post(
  '/:publicationId/schedule',
  requirePermission('publications:schedule'),
  validate(publicationIdParamSchema, 'params'),
  validate(schedulePublicationSchema, 'body'),
  publishingController.schedule.bind(publishingController)
);

// Reschedule
publishingRouter.patch(
  '/:publicationId/schedule',
  requirePermission('publications:schedule'),
  validate(publicationIdParamSchema, 'params'),
  validate(reschedulePublicationSchema, 'body'),
  publishingController.reschedule.bind(publishingController)
);

// Cancel
publishingRouter.post(
  '/:publicationId/cancel',
  requirePermission('publications:cancel'),
  validate(publicationIdParamSchema, 'params'),
  validate(cancelPublicationSchema, 'body'),
  publishingController.cancel.bind(publishingController)
);

// Publish Attempt History
publishingRouter.get(
  '/:publicationId/attempts',
  requirePermission('publications:read_attempts'),
  validate(publicationIdParamSchema, 'params'),
  publishingController.getAttempts.bind(publishingController)
);

// Manual Retry
publishingRouter.post(
  '/:publicationId/retry',
  requirePermission('publications:retry'),
  validate(publicationIdParamSchema, 'params'),
  validate(retryPublicationSchema, 'body'),
  publishingController.retry.bind(publishingController)
);
