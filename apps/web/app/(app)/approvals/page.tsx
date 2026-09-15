'use client';

import * as React from 'react';
import { useApprovalRequests, useSubmitApprovalAction } from '../../../lib/query/hooks/use-approvals';
import { ApprovalCard } from '../../../components/approvals/approval-card';
import { ApprovalActionModal } from '../../../components/approvals/approval-action-modal';
import { Tabs, Spinner, EmptyState } from '@voxera/ui';

export default function ApprovalsPage() {
  const [activeTab, setActiveTab] = React.useState('pending');
  const [selectedRequest, setSelectedRequest] = React.useState<any | null>(null);

  const { data: requests = [], isLoading } = useApprovalRequests({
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
      alert(err.message || 'Failed to submit approval decision');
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
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
          Approval Center
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
          Multi-stage governance and content quality verification workflows.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} variant="pills" />
      </div>

      {isLoading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Spinner size="lg" color="primary" />
        </div>
      ) : requests.length === 0 ? (
        <EmptyState
          title="No approval submissions"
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
