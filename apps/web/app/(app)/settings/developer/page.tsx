'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useApiKeys, useCreateApiKey, useDeleteApiKey } from '../../../../lib/query/hooks/use-developer';
import { Button, Input, Badge, Dialog, Spinner, EmptyState } from '@voxera/ui';
import { EMPTY_LIST } from '@/lib/query/empty';
import { QueryErrorState } from '@/components/feedback/query-error-state';
import { notify } from '@/lib/feedback/notify';
import { fmt } from '../../../../lib/i18n/format';

export default function DeveloperSettingsPage() {
  const { t } = useI18n();
  const { data: keys = EMPTY_LIST, isLoading, isError: loadFailed, error: loadError, refetch: retryLoad } = useApiKeys();
  const createMutation = useCreateApiKey();
  const deleteMutation = useDeleteApiKey();

  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [keyName, setKeyName] = React.useState('');
  const [generatedSecret, setGeneratedSecret] = React.useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyName.trim()) return;

    try {
      const result = await createMutation.mutateAsync({
        name: keyName.trim(),
        scopes: ['content:create', 'publishing:publish', 'analytics:read'],
      });
      setGeneratedSecret(result.apiKey);
      setKeyName('');
    } catch (err: any) {
      notify.error(err.message || 'Failed to create API key');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
            <T k="ui.settingsDeveloper.developerApiKeys" />
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            <T k="ui.settingsDeveloper.generateProgrammaticCredentialsToInterac" />
          </p>
        </div>

        <Button variant="default" size="sm" onClick={() => setIsModalOpen(true)} className="text-xs">
          + Generate New Key
        </Button>
      </div>

      {loadFailed ? (
        <QueryErrorState error={loadError} what="your API keys" onRetry={() => retryLoad()} />
      ) : isLoading ? (
        <div className="flex h-48 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Spinner size="md" color="primary" />
        </div>
      ) : keys.length === 0 ? (
        <EmptyState
          title={t('ui.settingsDeveloper.noApiKeysGenerated')}
          description="Create your first API key to enable external script integration."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
              <thead className="border-b border-slate-100 bg-slate-50/80 font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-950/40">
                <tr>
                  <th className="px-4 py-3"><T k="ui.settingsDeveloper.keyName" /></th>
                  <th className="px-4 py-3"><T k="ui.settingsDeveloper.prefix" /></th>
                  <th className="px-4 py-3"><T k="ui.settingsDeveloper.scopes" /></th>
                  <th className="px-4 py-3"><T k="ui.settingsDeveloper.lastUsed" /></th>
                  <th className="px-4 py-3 text-right"><T k="ui.audit.action" /></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {keys.map((k) => (
                  <tr key={k.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                      {k.name}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-400">
                      {k.keyPrefix}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {k.scopes.map((s) => (
                          <Badge key={s} variant="outline" size="sm" className="text-[10px]">
                            {s}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-400">
                      {k.lastUsedAt ? fmt.date(k.lastUsedAt) : 'Never'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => deleteMutation.mutate(k.id)}
                        className="text-xs"
                      >
                        <T k="ui.settingsDeveloper.revoke" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal */}
      <Dialog
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setGeneratedSecret(null);
        }}
        title={t('ui.settingsDeveloper.createApiKey')}
        maxWidth="md"
      >
        {generatedSecret ? (
          <div className="space-y-4 pt-2">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs dark:border-emerald-900/50 dark:bg-emerald-950/30">
              <span className="font-bold text-emerald-800 dark:text-emerald-300 block mb-1">
                <T k="ui.settingsDeveloper.makeSureToCopyYour" />
              </span>
              <p className="font-mono text-xs text-slate-900 dark:text-white select-all break-all bg-white dark:bg-slate-900 p-2 rounded border border-emerald-200 dark:border-emerald-800">
                {generatedSecret}
              </p>
            </div>
            <Button
              variant="default"
              size="sm"
              onClick={() => {
                setIsModalOpen(false);
                setGeneratedSecret(null);
              }}
              className="w-full text-xs"
            >
              <T k="ui.settingsDeveloper.iHaveSafelyCopiedThis" />
            </Button>
          </div>
        ) : (
          <form onSubmit={handleCreate} className="space-y-4 pt-2">
            <Input
              label={t('ui.settingsDeveloper.keyIdentifierName')}
              placeholder={t('ui.settingsDeveloper.eGBackendZapierWebhook')}
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
              required
            />
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <Button variant="outline" size="sm" type="button" onClick={() => setIsModalOpen(false)}>
                <T k="feedback.cancel" />
              </Button>
              <Button variant="default" size="sm" type="submit" isLoading={createMutation.isPending}>
                <T k="ui.settingsDeveloper.createKey" />
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
