import { Router } from 'express';
import { z } from 'zod';
import { IncidentModel, INCIDENT_IMPACTS, INCIDENT_STATUSES } from '@voxera/db/models/incident.model';
import { STATUS_COMPONENTS } from '@voxera/db/models/service-check.model';
import { notFound, ok, recordStaffAction, route } from '@voxera/staff-auth';

const objectId = z.string().regex(/^[0-9a-f]{24}$/i, 'Invalid id');

const createSchema = z.object({
  title: z.string().trim().min(3).max(160),
  impact: z.enum(INCIDENT_IMPACTS),
  components: z.array(z.enum(STATUS_COMPONENTS)).min(1),
  message: z.string().trim().min(3).max(4000),
});

const updateSchema = z.object({
  status: z.enum(INCIDENT_STATUSES),
  message: z.string().trim().min(3).max(4000),
});

/** Public incidents for the status page. Engineers write them; customers read them at /status. */
export function incidentRoutes(): Router {
  const router = Router();

  router.get('/', route(async (_req, res) => ok(res, await IncidentModel.find().sort({ startedAt: -1 }).limit(50).lean())));

  router.post(
    '/',
    route(async (req, res) => {
      const body = createSchema.parse(req.body);
      const now = new Date();
      const incident = await IncidentModel.create({
        title: body.title,
        impact: body.impact,
        components: body.components,
        status: 'investigating',
        startedAt: now,
        updates: [{ status: 'investigating', body: body.message, at: now, byEmail: req.staff!.email }],
        createdByStaffId: req.staff!.id,
      });
      await recordStaffAction(req, 'admin', { action: 'incident.create', targetType: 'incident', targetId: String(incident._id), metadata: { title: body.title, impact: body.impact } });
      ok(res, incident, 201);
    })
  );

  router.post(
    '/:id/updates',
    route(async (req, res) => {
      const body = updateSchema.parse(req.body);
      const incident = await IncidentModel.findById(objectId.parse(req.params.id));
      if (!incident) throw notFound('Incident not found');
      const now = new Date();
      incident.updates.push({ status: body.status, body: body.message, at: now, byEmail: req.staff!.email });
      incident.status = body.status;
      incident.resolvedAt = body.status === 'resolved' ? now : null;
      await incident.save();
      await recordStaffAction(req, 'admin', { action: 'incident.update', targetType: 'incident', targetId: String(incident._id), metadata: { status: body.status } });
      ok(res, incident);
    })
  );

  return router;
}
