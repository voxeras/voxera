'use client';

import * as React from 'react';
import { useWebhooks, useCreateWebhook, useDeleteWebhook } from '../../../../lib/query/hooks/use-developer';
import { Button, Input, Badge, Dialog, Spinner, EmptyState } from '@voxera/ui';
import { EMPTY_LIST } from '@/lib/query/empty';
import { QueryErrorState } from '@/components/feedback/query-error-state';
import { notify } from '@/lib/feedback/notify';

export default function WebhookSettingsPage() {
  const { data: webhooks = EMPTY_LIST, isLoading, isError: loadFailed, error: loadError, refetch: retryLoad } = useWebhooks();
  const createMutation = useCreateWebhook();
  const deleteMutation = useDeleteWebhook();

  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [url, setUrl] = React.useState('');
  const [description, setDescription] = React.useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;

    try {
      await createMutation.mutateAsync({
        url: url.trim(),
        description: description.trim() || undefined,
        events: ['publication.published', 'publication.failed', 'comment.received'],
      });
      setIsModalOpen(false);
      setUrl('');
      setDescription('');
    } catch (err: any) {
      notify.error(err.message || 'Failed to create webhook');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
            Webhook Endpoints
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            Receive authenticated HTTP POST callbacks when publishing and engagement events happen.
          </p>
        </div>

        <Button variant="default" size="sm" onClick={() => setIsModalOpen(true)} className="text-xs">
          + Add Webhook Endpoint
        </Button>
      </div>

      {loadFailed ? (
        <QueryErrorState error={loadError} what="your webhooks" onRetry={() => retryLoad()} />
      ) : isLoading ? (
        <div className="flex h-48 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Spinner size="md" color="primary" />
        </div>
      ) : webhooks.length === 0 ? (
        <EmptyState
          title="No Webhooks Configured"
          description="Register an HTTPS endpoint to stream real-time events to your external backend."
        />
      ) : (
        <div className="space-y-3">
          {webhooks.map((wh) => (
            <div
              key={wh.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center gap-4"
            >
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <Badge variant={wh.enabled ? 'success' : 'outline'} size="sm">
                    {wh.enabled ? 'Active' : 'Disabled'}
                  </Badge>
                  <span className="font-mono text-xs font-bold text-slate-900 dark:text-white truncate">
                    {wh.url}
                  </span>
                </div>
                {wh.description && (
                  <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">{wh.description}</p>
                )}
                <div className="flex flex-wrap gap-1 pt-1">
                  {wh.events.map((e) => (
                    <span
                      key={e}
                      className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    >
                      {e}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => deleteMutation.mutate(wh.id)}
                  className="text-xs"
                >
                  Delete
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      <Dialog
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Add Webhook Endpoint"
        maxWidth="md"
      >
        <form onSubmit={handleCreate} className="space-y-4 pt-2">
          <Input
            label="Endpoint URL (Must be HTTPS)"
            placeholder="https://api.yourcompany.com/webhooks/voxera"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            required
          />
          <Input
            label="Description (Optional)"
            placeholder="e.g. Primary server event stream"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button variant="outline" size="sm" type="button" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="default" size="sm" type="submit" isLoading={createMutation.isPending}>
              Register Webhook
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
