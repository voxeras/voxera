import { Schema, model, type Document } from 'mongoose';
import type { AutomationRun } from '@voxera/types';

export interface AutomationRunDocument extends Omit<AutomationRun, '_id'>, Document {}

const automationRunSchema = new Schema<AutomationRunDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    automationRuleId: { type: String, required: true, index: true },
    triggerEvent: { type: String, required: true },
    status: { type: String, enum: ['succeeded', 'failed', 'running'], required: true },
    stepsExecuted: { type: Number, required: true },
    totalSteps: { type: Number, required: true },
    durationMs: { type: Number, required: true },
    error: { type: String, default: null },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'automation_runs',
  }
);

export const AutomationRunModel = model<AutomationRunDocument>(
  'AutomationRun',
  automationRunSchema
);
