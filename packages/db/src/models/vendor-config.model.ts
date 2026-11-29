import mongoose, { Schema, Document } from 'mongoose';

/**
 * Admin settings for one vendor: on or off, when, for whom, which comes first in its category,
 * its keys (encrypted), monthly budget and contract. Read by the API's vendor registry.
 */
export interface IVendorConfigDocument extends Document {
  vendorId: string;
  enabled: boolean;
  /** Lower runs first within the category; the next one is the fallback. */
  priority: number;
  rollout: { mode: 'all' | 'plans' | 'orgs'; plans: string[]; organizationIds: string[] };
  /** Only active inside this daily window (in the given time zone), when set. */
  window: { enabled: boolean; start: string; end: string; timezone: string };
  schedules: Array<{
    _id?: unknown;
    action: 'on' | 'off';
    at: Date;
    note: string;
    createdBy: string;
    /** Scheduled switch-ons of paid vendors need a second person, like switching on by hand. */
    requiresApproval: boolean;
    approvedBy: string | null;
    doneAt: Date | null;
    outcome: 'applied' | 'not_approved' | null;
  }>;
  /** Encrypted JSON of key fields; never returned to clients. */
  keysEncrypted: string | null;
  keysLast4: Record<string, string>;
  monthlyBudgetUsd: number | null;
  /** Stop the vendor for everyone when the month's budget is used up. */
  hardCap: boolean;
  unitCostsUsd: Record<string, number>;
  budgetAlerts: { month: string; sent: number[] };
  contract: {
    plan: string;
    startDate: Date | null;
    renewalDate: Date | null;
    noticeDays: number | null;
    priceLockUntil: Date | null;
    accountManager: string;
    portalUrl: string;
    currency: string;
  };
  pendingApproval: { action: 'enable' | 'budget'; value: number | null; requestedBy: string; requestedByEmail: string; requestedAt: Date } | null;
  updatedByEmail: string | null;
}

const VendorConfigSchema = new Schema<IVendorConfigDocument>(
  {
    vendorId: { type: String, required: true, unique: true },
    enabled: { type: Boolean, default: false },
    priority: { type: Number, default: 100 },
    rollout: {
      mode: { type: String, enum: ['all', 'plans', 'orgs'], default: 'all' },
      plans: { type: [String], default: [] },
      organizationIds: { type: [String], default: [] },
    },
    window: {
      enabled: { type: Boolean, default: false },
      start: { type: String, default: '00:00' },
      end: { type: String, default: '23:59' },
      timezone: { type: String, default: 'Asia/Kolkata' },
    },
    schedules: [
      {
        action: { type: String, enum: ['on', 'off'], required: true },
        at: { type: Date, required: true },
        note: { type: String, default: '' },
        createdBy: { type: String, required: true },
        requiresApproval: { type: Boolean, default: false },
        approvedBy: { type: String, default: null },
        doneAt: { type: Date, default: null },
        outcome: { type: String, enum: ['applied', 'not_approved', null], default: null },
      },
    ],
    keysEncrypted: { type: String, default: null },
    keysLast4: { type: Schema.Types.Mixed, default: {} },
    monthlyBudgetUsd: { type: Number, default: null },
    hardCap: { type: Boolean, default: false },
    unitCostsUsd: { type: Schema.Types.Mixed, default: {} },
    budgetAlerts: { month: { type: String, default: '' }, sent: { type: [Number], default: [] } },
    contract: {
      plan: { type: String, default: '' },
      startDate: { type: Date, default: null },
      renewalDate: { type: Date, default: null },
      noticeDays: { type: Number, default: null },
      priceLockUntil: { type: Date, default: null },
      accountManager: { type: String, default: '' },
      portalUrl: { type: String, default: '' },
      currency: { type: String, default: 'USD' },
    },
    pendingApproval: { type: Schema.Types.Mixed, default: null },
    updatedByEmail: { type: String, default: null },
  },
  { timestamps: true, collection: 'vendor_configs' }
);

export const VendorConfigModel = mongoose.model<IVendorConfigDocument>('VendorConfig', VendorConfigSchema);
