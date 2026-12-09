/**
 * Print the SLO report for a month (default: last month) without the admin console.
 * Usage: pnpm --filter @voxera/admin-api exec tsx src/scripts/slo-report.ts [YYYY-MM] [--save]
 */
import { connectMongo, disconnectMongo } from '@voxera/db';
import { QueueService } from '../modules/queues/queue.service';
import { SloService } from '../modules/slo/slo.service';
import { previousMonth } from '../modules/slo/compute';

async function main() {
  const args = process.argv.slice(2);
  const month = args.find((a) => /^\d{4}-\d{2}$/.test(a)) || previousMonth(new Date());
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not set');
  await connectMongo({ uri, readPreference: 'primary', maxPoolSize: 2 });
  const queues = QueueService.forRedis(process.env.REDIS_URL || 'redis://localhost:6379');
  const slo = new SloService(queues);
  const report = args.includes('--save') ? await slo.save(month) : await slo.compute(month);
  console.table(report.results.map((r) => ({ slo: r.name, target: r.target, value: r.value, unit: r.unit, status: r.status, sample: r.sample, note: r.note || '' })));
  await queues.close();
  await disconnectMongo();
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
