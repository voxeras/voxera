import { Queue } from 'bullmq';
import { config } from '../../config/index';

const queues = new Map<string, Queue>();

function getQueue(name: string): Queue {
  const existing = queues.get(name);
  if (existing) return existing;
  const url = new URL(config.redisUrl);
  const queue = new Queue(name, {
    connection: {
      host: url.hostname,
      port: Number(url.port) || 6379,
      password: url.password || undefined,
    },
  });
  queues.set(name, queue);
  return queue;
}

export async function enqueueJob(name: string, data: unknown, jobName = name) {
  await getQueue(name).add(jobName, data);
}

/** Closes every queue opened by enqueueJob (used on shutdown and after each test file). */
export async function closeQueues(): Promise<void> {
  const open = [...queues.values()];
  queues.clear();
  await Promise.all(open.map((q) => q.close().catch(() => undefined)));
}
