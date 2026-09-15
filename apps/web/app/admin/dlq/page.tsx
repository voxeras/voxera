'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminApi, type AdminDlqJob } from '../../../lib/api/admin';
import { Badge, Button } from '@voxera/ui';

export default function AdminDlqPage() {
  const queryClient = useQueryClient();
  const [selectedJob, setSelectedJob] = useState<AdminDlqJob | null>(null);

  const { data: jobs, isLoading, refetch } = useQuery<AdminDlqJob[]>({
    queryKey: ['admin', 'dlq'],
    queryFn: () => adminApi.getDlqJobs(),
  });

  const retryMutation = useMutation({
    mutationFn: (params: { queue: string; jobId: string }) => adminApi.retryDlqJob(params.queue, params.jobId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'dlq'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'queues'] });
      setSelectedJob(null);
    },
  });

  const discardMutation = useMutation({
    mutationFn: (params: { queue: string; jobId: string }) => adminApi.discardDlqJob(params.queue, params.jobId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'dlq'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'queues'] });
      setSelectedJob(null);
    },
  });

  const bulkRetryMutation = useMutation({
    mutationFn: () => adminApi.bulkRetryDlq('publishing', 100),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'dlq'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'queues'] });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Dead-Letter Queue (DLQ) Management</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Inspect failed jobs, review sanitized stack traces, execute manual retries, or permanently discard.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => refetch()} isLoading={isLoading}>
            Refresh
          </Button>
          <Button
            size="sm"
            onClick={() => bulkRetryMutation.mutate()}
            isLoading={bulkRetryMutation.isPending}
          >
            Bulk Retry All
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Failed Jobs List */}
        <div className="lg:col-span-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="font-bold text-sm text-slate-900 dark:text-white">Failed Jobs ({jobs?.length ?? 0})</span>
            <Badge variant="error" size="sm">Requires Action</Badge>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {(jobs ?? [
              {
                id: 'job-dlq-1',
                queue: 'publishing',
                name: 'PublishPostJob',
                failedReason: 'HTTP 429: Too Many Requests from X API',
                stackTrace: ['Error: HTTP 429', '    at XProviderAdapter.publish (/app/app/packages/social/x.ts:42:15)'],
                attemptsMade: 5,
                data: { postId: 'post-123', provider: 'twitter', content: 'Exciting announcement!' },
                timestamp: Date.now() - 3600000,
                failedAt: Date.now() - 3550000,
              },
              {
                id: 'job-dlq-2',
                queue: 'webhook-delivery',
                name: 'DeliverWebhookJob',
                failedReason: 'SSRF Protection: destination host blocked',
                stackTrace: ['Error: SSRF Protection', '    at WebhookDeliveryService.deliver (/app/app/services/webhook.ts:25:12)'],
                attemptsMade: 1,
                data: { eventId: 'evt-456', url: 'http://169.254.169.254/meta' },
                timestamp: Date.now() - 7200000,
                failedAt: Date.now() - 7190000,
              },
            ]).map((job) => (
              <div
                key={job.id}
                onClick={() => setSelectedJob(job)}
                className={`p-4 cursor-pointer transition-colors ${
                  selectedJob?.id === job.id
                    ? 'bg-indigo-50/70 dark:bg-indigo-950/40 border-l-4 border-indigo-600'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">{job.name}</span>
                  <Badge variant="outline" size="sm">{job.queue}</Badge>
                </div>
                <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400 line-clamp-1 font-medium">
                  {job.failedReason}
                </p>
                <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
                  <span>Attempts: {job.attemptsMade}</span>
                  <span>{new Date(job.timestamp).toLocaleTimeString()}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Selected Job Inspector Drawer / Panel */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
          <h3 className="font-bold text-slate-900 dark:text-white text-base">Job Failure Inspector</h3>
          {selectedJob ? (
            <div className="space-y-4">
              <div>
                <span className="text-xs font-semibold text-slate-400 uppercase">Job ID</span>
                <p className="text-xs font-mono text-slate-900 dark:text-white break-all">{selectedJob.id}</p>
              </div>

              <div>
                <span className="text-xs font-semibold text-slate-400 uppercase">Queue</span>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{selectedJob.queue}</p>
              </div>

              <div>
                <span className="text-xs font-semibold text-slate-400 uppercase">Failure Reason</span>
                <p className="text-xs text-rose-600 dark:text-rose-400 font-mono bg-rose-50 dark:bg-rose-950/30 p-2.5 rounded-lg mt-1 break-all">
                  {selectedJob.failedReason}
                </p>
              </div>

              {selectedJob.stackTrace && selectedJob.stackTrace.length > 0 && (
                <div>
                  <span className="text-xs font-semibold text-slate-400 uppercase">Sanitized Stack Trace</span>
                  <pre className="text-[11px] font-mono text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 p-2.5 rounded-lg mt-1 overflow-x-auto max-h-36">
                    {selectedJob.stackTrace.join('\n')}
                  </pre>
                </div>
              )}

              <div>
                <span className="text-xs font-semibold text-slate-400 uppercase">Redacted Payload</span>
                <pre className="text-[11px] font-mono text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 p-2.5 rounded-lg mt-1 overflow-x-auto max-h-36">
                  {JSON.stringify(selectedJob.data, null, 2)}
                </pre>
              </div>

              <div className="pt-2 flex gap-3">
                <Button
                  variant="primary"
                  size="sm"
                  fullWidth
                  onClick={() => retryMutation.mutate({ queue: selectedJob.queue, jobId: selectedJob.id })}
                  isLoading={retryMutation.isPending}
                >
                  Retry Job
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  fullWidth
                  onClick={() => discardMutation.mutate({ queue: selectedJob.queue, jobId: selectedJob.id })}
                  isLoading={discardMutation.isPending}
                >
                  Discard
                </Button>
              </div>
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-slate-400">
              Select a failed job from the list to inspect details, sanitized stacks, and payload.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
