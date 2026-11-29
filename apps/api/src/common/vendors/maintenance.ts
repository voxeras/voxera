import { pullVendorUsage } from './usage-pulls';
import { VENDOR_CATALOG, scoreVendor, vendorDefinition } from '@voxera/constants';
import { VendorConfigModel } from '@voxera/db/models/vendor-config.model';
import { VendorScoreModel } from '@voxera/db/models/vendor-score.model';
import { vendorMonthMetrics } from '@voxera/db';
import { getRedisClient } from '../../config/redis';
import { logger } from '../utils/logger';
import { invalidateVendorCache, monthSpendUsd, VENDORS_CHANGED_CHANNEL } from './registry';

export const BUDGET_THRESHOLDS = [50, 80, 100];

async function alert(text: string) {
  logger.warn({ vendorAlert: text }, 'Vendor alert');
  const url = process.env.ALERT_SLACK_WEBHOOK_URL;
  if (!url) return;
  await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
    signal: AbortSignal.timeout(5000),
  }).catch(() => undefined);
}

export async function publishVendorChange() {
  invalidateVendorCache();
  try {
    await getRedisClient().publish(VENDORS_CHANGED_CHANNEL, String(Date.now()));
  } catch {
    // Other API instances pick the change up within 15 seconds anyway.
  }
}

/** Switches vendors on or off when their scheduled time arrives. */
export async function applyDueSchedules(now = new Date()) {
  const due = await VendorConfigModel.find({ schedules: { $elemMatch: { doneAt: null, at: { $lte: now } } } });
  let applied = 0;
  for (const cfg of due) {
    const pending = cfg.schedules
      .filter((s) => !s.doneAt && new Date(s.at) <= now)
      .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
    for (const s of pending) {
      const name = vendorDefinition(cfg.vendorId)?.name || cfg.vendorId;
      s.doneAt = now;
      if (s.requiresApproval && !s.approvedBy) {
        s.outcome = 'not_approved';
        await alert(`Scheduled switch-on of ${name} was skipped: nobody approved it.`);
        continue;
      }
      cfg.enabled = s.action === 'on';
      s.outcome = 'applied';
      applied++;
      await alert(`Vendor ${name} switched ${s.action} by schedule${s.note ? `: ${s.note}` : ''}.`);
    }
    cfg.markModified('schedules');
    await cfg.save();
  }
  if (applied) await publishVendorChange();
  return { applied };
}

/** Alerts once per month at 50%, 80% and 100% of each vendor's budget. */
export async function checkVendorBudgets(now = new Date()) {
  const month = now.toISOString().slice(0, 7);
  const configs = await VendorConfigModel.find({ monthlyBudgetUsd: { $gt: 0 } });
  let sent = 0;
  for (const cfg of configs) {
    const spend = await monthSpendUsd(cfg.vendorId, now);
    const pct = (spend / (cfg.monthlyBudgetUsd || 1)) * 100;
    const already = cfg.budgetAlerts?.month === month ? cfg.budgetAlerts.sent : [];
    const crossed = BUDGET_THRESHOLDS.filter((t) => pct >= t && !already.includes(t));
    if (!crossed.length) continue;
    const top = Math.max(...crossed);
    const name = vendorDefinition(cfg.vendorId)?.name || cfg.vendorId;
    const paused = top >= 100 && cfg.hardCap ? ' It is now paused until next month or until the budget is raised.' : '';
    await alert(`${name} has used ${Math.round(pct)}% of its $${cfg.monthlyBudgetUsd} monthly budget ($${spend.toFixed(2)}).${paused}`);
    cfg.budgetAlerts = { month, sent: [...already, ...crossed] };
    await cfg.save();
    sent++;
  }
  return { sent };
}

/** Saves this month's score for every integrated vendor (and last month's, early in a month). */
export async function snapshotVendorScores(now = new Date()) {
  const months = [now.toISOString().slice(0, 7)];
  if (now.getUTCDate() <= 2) months.push(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 15)).toISOString().slice(0, 7));
  let saved = 0;
  for (const def of VENDOR_CATALOG.filter((v) => v.integrated)) {
    for (const month of months) {
      const m = await vendorMonthMetrics(def.id, month);
      const s = scoreVendor(def, { ...m, errors: m.failures });
      await VendorScoreModel.updateOne(
        { vendorId: def.id, month },
        {
          $set: {
            reliability: s?.reliability ?? null,
            quality: s?.quality ?? null,
            value: s?.value ?? null,
            score: s?.score ?? null,
            metrics: { ...m, successRate: s?.successRate ?? null, avgLatencyMs: s?.avgLatencyMs ?? null },
          },
        },
        { upsert: true }
      );
      saved++;
    }
  }
  return { saved };
}

/** Runs every minute from the worker. Budgets and scores only every 15 minutes. */
export async function vendorTick(now = new Date()) {
  const schedules = await applyDueSchedules(now);
  if (now.getUTCMinutes() % 15 !== 0) return { ...schedules };
  const [budgets, scores, usage] = await Promise.all([
    checkVendorBudgets(now),
    snapshotVendorScores(now),
    // The vendors' own usage counters, every 6 hours, for checking bills against our metering.
    pullVendorUsage(now).catch(() => ({ pulled: 0 })),
  ]);
  return { ...schedules, budgetAlerts: budgets.sent, scores: scores.saved, usagePulled: usage.pulled };
}
