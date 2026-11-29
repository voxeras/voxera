'use client';

import { useI18n } from '@/lib/i18n/provider';
import { T } from '../../../components/i18n/t';

import * as React from 'react';
import { useApprovalRequests, useSubmitApprovalAction } from '../../../lib/query/hooks/use-approvals';
import { ApprovalCard } from '../../../components/approvals/approval-card';
import { ApprovalActionModal } from '../../../components/approvals/approval-action-modal';
import { Tabs, Spinner, EmptyState, Button } from '@voxera/ui';
import { apiClient } from '../../../lib/api/client';
import { approvalsApi } from '../../../lib/api/approvals';
import { EMPTY_LIST } from '@/lib/query/empty';
import { QueryErrorState } from '@/components/feedback/query-error-state';
import { notify } from '@/lib/feedback/notify';

export default function ApprovalsPage() {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = React.useState('pending');
  const [selectedRequest, setSelectedRequest] = React.useState<any | null>(null);
  const [clientViewLink, setClientViewLink] = React.useState<string | null>(null);
  const [pathName, setPathName] = React.useState('');
  const [pathRole, setPathRole] = React.useState('manager');
  const [pathNote, setPathNote] = React.useState<string | null>(null);

  const { data: requests = EMPTY_LIST, isLoading, isError: loadFailed, error: loadError, refetch: retryLoad } = useApprovalRequests({
    status: activeTab !== 'all' ? activeTab : undefined,
  });

  const submitActionMutation = useSubmitApprovalAction();

  const handleActionSubmit = async (
    action: 'approve' | 'reject' | 'changes_requested',
    comment: string
  ) => {
    if (!selectedRequest) return;
    try {
      await submitActionMutation.mutateAsync({
        requestId: selectedRequest._id,
        action,
        comment,
      });
      setSelectedRequest(null);
    } catch (err: any) {
      notify.error(err.message || 'Failed to submit approval decision');
    }
  };

  const tabs = [
    { id: 'pending', label: 'Needs Review' },
    { id: 'approved', label: 'Approved' },
    { id: 'changes_requested', label: 'Changes Requested' },
    { id: 'rejected', label: 'Rejected' },
    { id: 'all', label: 'All Submissions' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            <T k="pages.approvals" />
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            <T k="ui.approvals.multiStageGovernanceAndContent" />
          </p>
        </div>
        <div className="space-y-2">
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              const data = await apiClient.post<{ token: string }>('/api/v1/client-view');
              const url = `${window.location.origin}/client/${data.token}`;
              setClientViewLink(url);
              await navigator.clipboard.writeText(url).catch(() => undefined);
            }}
          >
            <T k="ui.approvals.clientView" />
          </Button>
          {clientViewLink ? <p className="max-w-xs break-all text-[11px] text-slate-500">{clientViewLink}</p> : null}
        </div>
      </div>

      <form
        className="flex flex-wrap items-end gap-2 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
        onSubmit={async (event) => {
          event.preventDefault();
          setPathNote(null);
          try {
            await approvalsApi.createWorkflow({
              name: pathName.trim(),
              steps: [
                {
                  sequence: 1,
                  name: 'Review',
                  mode: 'sequential',
                  assignedActors: [{ type: 'workspace_role', id: pathRole }],
                  requiredApprovals: 1,
                },
              ],
            });
            setPathName('');
            setPathNote('Approval path saved.');
          } catch (err: any) {
            setPathNote(err.message || 'The approval path could not be saved.');
          }
        }}
      >
        <label className="text-xs text-slate-500">
          <T k="ui.approvals.pathName" />
          <input
            value={pathName}
            onChange={(event) => setPathName(event.target.value)}
            required
            className="mt-1 block rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700"
          />
        </label>
        <label className="text-xs text-slate-500">
          <T k="ui.approvals.workspaceRole" />
          <select
            value={pathRole}
            onChange={(event) => setPathRole(event.target.value)}
            className="mt-1 block rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700"
          >
            <option value="manager"><T k="ads.seniority.5" /></option>
            <option value="editor"><T k="ui.approvals.editor" /></option>
            <option value="contributor"><T k="ui.approvals.contributor" /></option>
          </select>
        </label>
        <Button size="sm" type="submit">
          <T k="ui.approvals.savePath" />
        </Button>
        {pathNote ? <p className="text-xs text-slate-500">{pathNote}</p> : null}
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} variant="pills" />
      </div>

      {loadFailed ? (
        <QueryErrorState error={loadError} what="approvals" onRetry={() => retryLoad()} />
      ) : isLoading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Spinner size="lg" color="primary" />
        </div>
      ) : requests.length === 0 ? (
        <EmptyState
          title={t('ui.approvals.noApprovalSubmissions')}
          description={
            activeTab === 'pending'
              ? 'Great news! All content submissions have been reviewed.'
              : 'No submissions found matching the selected filter.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {requests.map((req) => (
            <ApprovalCard
              key={req._id}
              request={req}
              onReview={(r) => setSelectedRequest(r)}
            />
          ))}
        </div>
      )}

      {selectedRequest && (
        <ApprovalActionModal
          isOpen={Boolean(selectedRequest)}
          onClose={() => setSelectedRequest(null)}
          request={selectedRequest}
          isLoading={submitActionMutation.isPending}
          onSubmit={handleActionSubmit}
        />
      )}
    </div>
  );
}
