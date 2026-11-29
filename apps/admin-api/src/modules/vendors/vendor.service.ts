import { VENDOR_CATALOG, scoreVendor, vendorDefinition, type VendorDefinition } from '@voxera/constants';
import { VendorConfigModel, type IVendorConfigDocument } from '@voxera/db/models/vendor-config.model';
import { VendorInvoiceModel } from '@voxera/db/models/vendor-invoice.model';
import { VendorReportedUsageModel } from '@voxera/db/models/vendor-reported-usage.model';
import { VendorScoreModel } from '@voxera/db/models/vendor-score.model';
import { VendorUsageModel } from '@voxera/db/models/vendor-usage.model';
import { decryptVendorKeys, encryptVendorKeys, forecastMonthSpend, vendorMonthMetrics, vendorUsageDetail } from '@voxera/db';
import { badRequest, forbidden, notFound } from '@voxera/staff-auth';

export interface StaffActor {
  id: string;
  email: string;
  roles: string[];
}

const month = (d = new Date()) => d.toISOString().slice(0, 7);
const DAY = 86_400_000;
const round2 = (n: number) => Math.round(n * 100) / 100;

function definitionOr404(vendorId: string): VendorDefinition {
  const def = vendorDefinition(vendorId);
  if (!def) throw notFound('Vendor not found');
  return def;
}

/** Settings exist from the first change. Built-in vendors start on, everything else off. */
async function configFor(vendorId: string) {
  const def = definitionOr404(vendorId);
  return (
    (await VendorConfigModel.findOne({ vendorId })) ||
    new VendorConfigModel({ vendorId, enabled: def.available && def.integrated && def.defaultOn, priority: 100 + VENDOR_CATALOG.indexOf(def) })
  );
}

function publicConfig(def: VendorDefinition, cfg: IVendorConfigDocument | null) {
  const c = cfg?.toObject?.() ?? cfg;
  return {
    enabled: c ? c.enabled : def.available && def.integrated && def.defaultOn,
    priority: c?.priority ?? 100 + VENDOR_CATALOG.indexOf(def),
    rollout: c?.rollout ?? { mode: 'all', plans: [], organizationIds: [] },
    window: c?.window ?? { enabled: false, start: '00:00', end: '23:59', timezone: 'Asia/Kolkata' },
    schedules: (c?.schedules || [])
      .map((s: Record<string, unknown>) => ({
        id: String(s._id),
        action: s.action,
        at: s.at,
        note: s.note,
        createdBy: s.createdBy,
        requiresApproval: Boolean(s.requiresApproval),
        approvedBy: s.approvedBy ?? null,
        doneAt: s.doneAt,
        outcome: s.outcome ?? null,
      }))
      .sort((a: { at: Date }, b: { at: Date }) => new Date(b.at).getTime() - new Date(a.at).getTime()),
    keysSaved: Object.keys(c?.keysLast4 || {}),
    keysLast4: c?.keysLast4 || {},
    monthlyBudgetUsd: c?.monthlyBudgetUsd ?? null,
    hardCap: c?.hardCap ?? false,
    unitCostsUsd: { ...def.unitCostsUsd, ...(c?.unitCostsUsd || {}) },
    contract: c?.contract ?? null,
    pendingApproval: c?.pendingApproval ?? null,
    updatedByEmail: c?.updatedByEmail ?? null,
  };
}

function statusOf(def: VendorDefinition, cfg: ReturnType<typeof publicConfig>, successRate: number | null, calls: number) {
  if (!def.integrated) return 'contract';
  if (!def.available) return 'not_integrated';
  if (!cfg.enabled) return cfg.schedules.some((s: { doneAt: unknown; action: unknown }) => !s.doneAt && s.action === 'on') ? 'scheduled' : 'off';
  if (calls >= 20 && successRate !== null && successRate < 80) return 'failing';
  return 'on';
}

export class VendorService {
  async list(now = new Date()) {
    const [configs, pendingInvoices, scores] = await Promise.all([
      VendorConfigModel.find({}),
      VendorInvoiceModel.find({ status: { $ne: 'paid' } }).sort({ dueDate: 1 }).lean(),
      VendorScoreModel.find({ month: month(now) }).lean(),
    ]);
    const byId = new Map(configs.map((c) => [c.vendorId, c]));
    return Promise.all(
      VENDOR_CATALOG.map(async (def) => {
        const cfg = publicConfig(def, byId.get(def.id) || null);
        const m = def.integrated ? await vendorMonthMetrics(def.id, month(now)) : null;
        const s = m ? scoreVendor(def, { ...m, errors: m.failures }) : null;
        const nextBill = pendingInvoices.find((i) => i.vendorId === def.id) || null;
        const stored = scores.find((x) => x.vendorId === def.id);
        return {
          id: def.id,
          name: def.name,
          category: def.category,
          paid: def.paid,
          integrated: def.integrated,
          available: def.available,
          status: statusOf(def, cfg, s?.successRate ?? null, m?.calls || 0),
          enabled: cfg.enabled,
          spendMonthUsd: m?.costUsd ?? 0,
          forecastMonthUsd: m ? forecastMonthSpend(m.costUsd, now) : 0,
          monthlyBudgetUsd: cfg.monthlyBudgetUsd,
          successRate: s?.successRate ?? null,
          score: s?.score ?? stored?.score ?? null,
          staffRating: stored?.staffRating ?? null,
          nextBill: nextBill
            ? { id: String(nextBill._id), amount: nextBill.amount, currency: nextBill.currency, dueDate: nextBill.dueDate, overdue: new Date(nextBill.dueDate) < now && nextBill.status === 'pending', status: nextBill.status }
            : null,
          pendingApproval: cfg.pendingApproval,
          priority: cfg.priority,
        };
      })
    );
  }

  async get(vendorId: string) {
    const def = definitionOr404(vendorId);
    const cfg = await VendorConfigModel.findOne({ vendorId });
    return { definition: def, config: publicConfig(def, cfg) };
  }

  private async save(cfg: IVendorConfigDocument, actor: StaffActor) {
    cfg.updatedByEmail = actor.email;
    await cfg.save();
  }

  /**
   * On/off, priority, rollout, window and price overrides. Switching OFF is immediate (kill
   * switch). Switching a PAID vendor ON waits for a second person's approval.
   */
  async updateControl(
    vendorId: string,
    actor: StaffActor,
    body: Partial<{ enabled: boolean; priority: number; rollout: IVendorConfigDocument['rollout']; window: IVendorConfigDocument['window']; unitCostsUsd: Record<string, number> }>
  ) {
    const def = definitionOr404(vendorId);
    if (!def.integrated) throw badRequest('This vendor isn’t called by the app, so there is nothing to switch. Track its bills and contract instead.');
    const cfg = await configFor(vendorId);
    let needsApproval = false;
    if (body.enabled === true && !cfg.enabled) {
      if (!def.available) throw badRequest(`${def.name} isn’t built into Voxera yet.`);
      if (def.paid && !actor.roles.includes('superadmin')) {
        if (cfg.monthlyBudgetUsd == null) throw badRequest('Set a monthly budget before switching on a paid vendor.');
        cfg.pendingApproval = { action: 'enable', value: null, requestedBy: actor.id, requestedByEmail: actor.email, requestedAt: new Date() };
        needsApproval = true;
      } else {
        cfg.enabled = true;
      }
    } else if (body.enabled === false) {
      cfg.enabled = false;
      if (cfg.pendingApproval?.action === 'enable') cfg.pendingApproval = null;
    }
    if (body.priority !== undefined) cfg.priority = body.priority;
    if (body.rollout) cfg.rollout = body.rollout;
    if (body.window) cfg.window = body.window;
    if (body.unitCostsUsd) {
      cfg.unitCostsUsd = body.unitCostsUsd;
      cfg.markModified('unitCostsUsd');
    }
    await this.save(cfg, actor);
    return { config: publicConfig(def, cfg), needsApproval };
  }

  /** The second person approves a waiting switch-on or budget increase. */
  async approve(vendorId: string, actor: StaffActor) {
    const def = definitionOr404(vendorId);
    const cfg = await configFor(vendorId);
    const p = cfg.pendingApproval;
    if (!p) throw badRequest('Nothing is waiting for approval.');
    if (p.requestedBy === actor.id) throw forbidden('Someone other than the person who asked has to approve this.');
    if (p.action === 'enable') cfg.enabled = true;
    if (p.action === 'budget') cfg.monthlyBudgetUsd = p.value;
    cfg.pendingApproval = null;
    await this.save(cfg, actor);
    return { config: publicConfig(def, cfg), approved: p.action };
  }

  async reject(vendorId: string, actor: StaffActor) {
    const def = definitionOr404(vendorId);
    const cfg = await configFor(vendorId);
    if (!cfg.pendingApproval) throw badRequest('Nothing is waiting for approval.');
    cfg.pendingApproval = null;
    await this.save(cfg, actor);
    return { config: publicConfig(def, cfg) };
  }

  async addSchedule(vendorId: string, actor: StaffActor, body: { action: 'on' | 'off'; at: Date; note: string }, now = new Date()) {
    const def = definitionOr404(vendorId);
    if (!def.integrated || !def.available) throw badRequest(`${def.name} can’t be switched by the app.`);
    if (body.at.getTime() <= now.getTime() + 30_000) throw badRequest('Pick a time in the future.');
    const cfg = await configFor(vendorId);
    if (body.action === 'on' && def.paid && cfg.monthlyBudgetUsd == null) throw badRequest('Set a monthly budget before scheduling a paid vendor to switch on.');
    if (cfg.schedules.filter((s) => !s.doneAt).length >= 20) throw badRequest('A vendor can have up to 20 upcoming schedules.');
    const requiresApproval = body.action === 'on' && def.paid && !actor.roles.includes('superadmin');
    cfg.schedules.push({ action: body.action, at: body.at, note: body.note, createdBy: actor.email, requiresApproval, approvedBy: null, doneAt: null, outcome: null });
    await this.save(cfg, actor);
    return publicConfig(def, cfg);
  }

  /** A second person approves a scheduled switch-on of a paid vendor. */
  async approveSchedule(vendorId: string, actor: StaffActor, scheduleId: string) {
    const def = definitionOr404(vendorId);
    const cfg = await configFor(vendorId);
    const s = cfg.schedules.find((x) => String(x._id) === scheduleId);
    if (!s || s.doneAt) throw notFound('Schedule not found or already done');
    if (!s.requiresApproval || s.approvedBy) throw badRequest('This schedule doesn’t need approval.');
    if (s.createdBy === actor.email) throw forbidden('Someone other than the person who scheduled it has to approve it.');
    s.approvedBy = actor.email;
    cfg.markModified('schedules');
    await this.save(cfg, actor);
    return publicConfig(def, cfg);
  }

  async deleteSchedule(vendorId: string, actor: StaffActor, scheduleId: string) {
    const def = definitionOr404(vendorId);
    const cfg = await configFor(vendorId);
    const before = cfg.schedules.length;
    cfg.schedules = cfg.schedules.filter((s) => String(s._id) !== scheduleId || Boolean(s.doneAt)) as never;
    if (cfg.schedules.length === before) throw notFound('Schedule not found or already done');
    await this.save(cfg, actor);
    return publicConfig(def, cfg);
  }

  /** Saves keys encrypted. Blank fields keep the saved value; "-" removes it. */
  async setKeys(vendorId: string, actor: StaffActor, fields: Record<string, string>) {
    const def = definitionOr404(vendorId);
    const allowed = new Set(def.keyFields.map((f) => f.field));
    const unknown = Object.keys(fields).filter((f) => !allowed.has(f));
    if (unknown.length) throw badRequest(`Unknown key fields: ${unknown.join(', ')}`);
    const cfg = await configFor(vendorId);
    const current = decryptVendorKeys(cfg.keysEncrypted);
    for (const [field, value] of Object.entries(fields)) {
      const v = value.trim();
      if (!v) continue;
      if (v === '-') delete current[field];
      else current[field] = v;
    }
    cfg.keysEncrypted = Object.keys(current).length ? encryptVendorKeys(current) : null;
    cfg.keysLast4 = Object.fromEntries(Object.entries(current).map(([k, v]) => [k, v.slice(-4)]));
    cfg.markModified('keysLast4');
    await this.save(cfg, actor);
    return { keysLast4: cfg.keysLast4, changed: Object.keys(fields).filter((f) => fields[f]!.trim()) };
  }

  /** Lowering a budget is immediate; raising it needs a second person (setting the first budget doesn't). */
  async setBudget(vendorId: string, actor: StaffActor, body: { monthlyBudgetUsd: number | null; hardCap?: boolean }) {
    const def = definitionOr404(vendorId);
    const cfg = await configFor(vendorId);
    if (body.hardCap !== undefined) cfg.hardCap = body.hardCap;
    let needsApproval = false;
    const next = body.monthlyBudgetUsd;
    const cur = cfg.monthlyBudgetUsd;
    if (next !== undefined) {
      const raising = cur != null && (next === null || next > cur);
      if (raising && !actor.roles.includes('superadmin')) {
        cfg.pendingApproval = { action: 'budget', value: next, requestedBy: actor.id, requestedByEmail: actor.email, requestedAt: new Date() };
        needsApproval = true;
      } else {
        cfg.monthlyBudgetUsd = next;
      }
    }
    await this.save(cfg, actor);
    return { config: publicConfig(def, cfg), needsApproval };
  }

  async setContract(vendorId: string, actor: StaffActor, contract: IVendorConfigDocument['contract']) {
    const def = definitionOr404(vendorId);
    const cfg = await configFor(vendorId);
    cfg.contract = contract;
    await this.save(cfg, actor);
    return publicConfig(def, cfg);
  }

  // ---- Bills ----

  /** Metered cost for the bill's period, and how far the bill is from it. */
  /** What the vendor's own API reported for the last 6 months (pulled every 6 hours by the API). */
  async reportedUsage(vendorId: string) {
    const rows = await VendorReportedUsageModel.find({ vendorId }).sort({ month: -1 }).limit(6).lean();
    return rows.map((r) => ({ month: r.month, fetchedAt: r.fetchedAt, unit: r.unit, used: r.used, limit: r.limit, remaining: r.remaining, ourUnits: r.ourUnits, gapPercent: r.gapPercent, flagged: r.gapPercent !== null && r.gapPercent > 10, error: r.error }));
  }

  private async reconcile(inv: { vendorId: string; periodStart: Date; periodEnd: Date; amountUsd: number }) {
    const def = vendorDefinition(inv.vendorId);
    if (!def?.integrated) return { meteredUsd: null, gapPct: null, flagged: false };
    const from = new Date(inv.periodStart).toISOString().slice(0, 10);
    const to = new Date(inv.periodEnd).toISOString().slice(0, 10);
    const [row] = await VendorUsageModel.aggregate([
      { $match: { vendorId: inv.vendorId, day: { $gte: from, $lte: to } } },
      { $group: { _id: null, usd: { $sum: '$costUsd' } } },
    ]);
    const metered = round2(row?.usd || 0);
    if (!inv.amountUsd) return { meteredUsd: metered, gapPct: null, flagged: metered > 0 };
    const gapPct = Math.round(((inv.amountUsd - metered) / inv.amountUsd) * 1000) / 10;
    return { meteredUsd: metered, gapPct, flagged: Math.abs(gapPct) > 10 };
  }

  async listInvoices(vendorId?: string, now = new Date()): Promise<Array<Record<string, unknown>>> {
    const rows = await VendorInvoiceModel.find(vendorId ? { vendorId } : {}).sort({ dueDate: -1 }).limit(200).lean();
    return Promise.all(
      rows.map(async (r) => ({
        ...r,
        id: String(r._id),
        overdue: r.status === 'pending' && new Date(r.dueDate) < now,
        vendorName: vendorDefinition(r.vendorId)?.name || r.vendorId,
        reconciliation: await this.reconcile(r),
      }))
    );
  }

  async createInvoice(
    vendorId: string,
    actor: StaffActor,
    body: { number: string; periodStart: Date; periodEnd: Date; amount: number; currency: string; amountUsd: number; dueDate: Date; documentUrl: string; notes: string }
  ) {
    definitionOr404(vendorId);
    if (body.periodEnd < body.periodStart) throw badRequest('The period ends before it starts.');
    if (await VendorInvoiceModel.exists({ vendorId, number: body.number })) throw badRequest(`Bill ${body.number} is already recorded.`);
    const inv = await VendorInvoiceModel.create({ ...body, vendorId, createdByEmail: actor.email });
    return { ...inv.toObject(), id: String(inv._id), reconciliation: await this.reconcile(inv) };
  }

  async updateInvoice(invoiceId: string, actor: StaffActor, body: Partial<{ status: 'pending' | 'paid' | 'disputed'; notes: string; documentUrl: string; paidAt: Date }>) {
    const inv = await VendorInvoiceModel.findById(invoiceId);
    if (!inv) throw notFound('Bill not found');
    if (body.status) {
      inv.status = body.status;
      if (body.status === 'paid') {
        inv.paidAt = body.paidAt || new Date();
        inv.paidByEmail = actor.email;
      } else {
        inv.paidAt = null;
        inv.paidByEmail = null;
      }
    }
    if (body.notes !== undefined) inv.notes = body.notes;
    if (body.documentUrl !== undefined) inv.documentUrl = body.documentUrl;
    await inv.save();
    return { ...inv.toObject(), id: String(inv._id), reconciliation: await this.reconcile(inv) };
  }

  // ---- Usage and value ----

  async usage(vendorId: string, days = 30, now = new Date()) {
    const def = definitionOr404(vendorId);
    const since = new Date(now.getTime() - (days - 1) * DAY).toISOString().slice(0, 10);
    const [detail, m, cfg] = await Promise.all([vendorUsageDetail(vendorId, since), vendorMonthMetrics(vendorId, month(now)), VendorConfigModel.findOne({ vendorId }).lean()]);
    const budget = cfg?.monthlyBudgetUsd ?? null;
    return {
      ...detail,
      month: { ...m, forecastUsd: forecastMonthSpend(m.costUsd, now), budgetUsd: budget, budgetUsedPct: budget ? Math.round((m.costUsd / budget) * 100) : null },
      unitCostsUsd: { ...def.unitCostsUsd, ...((cfg?.unitCostsUsd as Record<string, number>) || {}) },
    };
  }

  async value(vendorId: string, now = new Date()) {
    const def = definitionOr404(vendorId);
    const [history, m] = await Promise.all([VendorScoreModel.find({ vendorId }).sort({ month: -1 }).limit(12).lean(), def.integrated ? vendorMonthMetrics(vendorId, month(now)) : null]);
    const live = m ? scoreVendor(def, { ...m, errors: m.failures }) : null;
    const target = def.outcomes.find((o) => o.targetPerUsd > 0);
    const outcomesPerUsd = target && m?.costUsd ? round2((m.outcomes[target.name] || 0) / m.costUsd) : null;
    const lowMonths = history.slice(0, 2).filter((h) => h.score != null && h.score < 50).length;
    return {
      current: live ? { month: month(now), ...live, metrics: m, outcomesPerUsd, targetPerUsd: target?.targetPerUsd ?? null } : null,
      outcomes: def.outcomes,
      qualityPenalty: def.qualityPenalty || null,
      history: history.map((h) => ({ month: h.month, score: h.score, reliability: h.reliability, quality: h.quality, value: h.value, staffRating: h.staffRating, staffNote: h.staffNote, ratedByEmail: h.ratedByEmail })),
      reviewAtRenewal: lowMonths >= 2,
    };
  }

  async rate(vendorId: string, actor: StaffActor, body: { month: string; rating: number; note: string }) {
    definitionOr404(vendorId);
    await VendorScoreModel.updateOne(
      { vendorId, month: body.month },
      { $set: { staffRating: body.rating, staffNote: body.note, ratedByEmail: actor.email } },
      { upsert: true }
    );
    return this.value(vendorId);
  }

  /** What needs someone's attention: bills, renewals, budgets and approvals. */
  async attention(now = new Date()) {
    const [pending, configs] = await Promise.all([VendorInvoiceModel.find({ status: 'pending' }).lean(), VendorConfigModel.find({}).lean()]);
    const items: Array<{ kind: string; vendorId: string; vendorName: string; text: string; severity: 'red' | 'amber'; at: Date | null }> = [];
    const name = (id: string) => vendorDefinition(id)?.name || id;
    for (const inv of pending) {
      const due = new Date(inv.dueDate);
      if (due < now) items.push({ kind: 'bill_overdue', vendorId: inv.vendorId, vendorName: name(inv.vendorId), text: `Bill ${inv.number} (${inv.currency} ${inv.amount}) was due ${due.toISOString().slice(0, 10)}`, severity: 'red', at: due });
      else if (due.getTime() - now.getTime() <= 7 * DAY) items.push({ kind: 'bill_due', vendorId: inv.vendorId, vendorName: name(inv.vendorId), text: `Bill ${inv.number} (${inv.currency} ${inv.amount}) is due ${due.toISOString().slice(0, 10)}`, severity: 'amber', at: due });
    }
    for (const c of configs) {
      if (c.pendingApproval) items.push({ kind: 'approval', vendorId: c.vendorId, vendorName: name(c.vendorId), text: `${c.pendingApproval.requestedByEmail} asked to ${c.pendingApproval.action === 'enable' ? 'switch it on' : `raise the budget to $${c.pendingApproval.value}`}`, severity: 'amber', at: c.pendingApproval.requestedAt });
      const renewal = c.contract?.renewalDate ? new Date(c.contract.renewalDate) : null;
      if (renewal) {
        const decideBy = new Date(renewal.getTime() - (c.contract?.noticeDays || 0) * DAY);
        if (decideBy.getTime() - now.getTime() <= 30 * DAY && renewal > now) {
          items.push({ kind: 'renewal', vendorId: c.vendorId, vendorName: name(c.vendorId), text: `Renews ${renewal.toISOString().slice(0, 10)}; give notice by ${decideBy.toISOString().slice(0, 10)} to change or cancel`, severity: decideBy < now ? 'red' : 'amber', at: decideBy });
        }
      }
      if (c.monthlyBudgetUsd) {
        const m = await vendorMonthMetrics(c.vendorId, month(now));
        const pct = Math.round((m.costUsd / c.monthlyBudgetUsd) * 100);
        if (pct >= 80) items.push({ kind: 'budget', vendorId: c.vendorId, vendorName: name(c.vendorId), text: `${pct}% of the $${c.monthlyBudgetUsd} monthly budget used`, severity: pct >= 100 ? 'red' : 'amber', at: null });
      }
    }
    return items.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'red' ? -1 : 1));
  }
}

export const vendorService = new VendorService();
