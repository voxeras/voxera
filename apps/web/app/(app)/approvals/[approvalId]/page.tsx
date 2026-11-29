'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useApprovalRequest, useSubmitApprovalAction } from '../../../../lib/query/hooks/use-approvals';
import { ApprovalStatusBadge, Button, Spinner, Textarea } from '@voxera/ui';
import { notify } from '@/lib/feedback/notify';

export default function ApprovalDetailPage() {
  const { t } = useI18n();
  const params = useParams();
  const router = useRouter();
  const requestId = params.approvalId as string;

  const { data: request, isLoading } = useApprovalRequest(requestId);
  const submitMutation = useSubmitApprovalAction();
  const [comment, setComment] = React.useState('');

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Spinner size="lg" color="primary" />
      </div>
    );
  }

  if (!request) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white"><T k="ui.approvalsApprovalId.approvalRequestNotFound" /></h2>
        <Button variant="outline" size="sm" className="mt-4" onClick={() => router.push('/approvals')}>
          <T k="ui.approvalsApprovalId.returnToApprovals" />
        </Button>
      </div>
    );
  }

  const handleDecision = async (action: 'approve' | 'reject' | 'changes_requested') => {
    try {
      await submitMutation.mutateAsync({
        requestId,
        action,
        comment,
      });
      router.push('/approvals');
    } catch (err: any) {
      notify.error(err.message || 'Failed to submit decision');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => router.push('/approvals')}>
            ← Back
          </Button>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            <T k="ui.approvalsApprovalId.approvalReviewV" />{request.contentVersion})
          </h1>
        </div>

        <ApprovalStatusBadge status={request.status} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left Column: Content Under Review */}
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              <T k="ui.approvalsApprovalId.contentSubmission" />
            </span>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-800 dark:text-slate-200">
              {(request as any).contentSnapshot?.text || (request as any).contentItemId?.content?.text || (request as any).notes || 'Content under review'}
            </p>
          </div>

          {/* Workflow Stage Stepper */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-4 text-sm font-bold text-slate-900 dark:text-white">
              <T k="ui.approvalsApprovalId.workflowStagesProgress" />
            </h3>

            <div className="space-y-3">
              {((request as any).stages || []).map((stage: any, idx: number) => {
                const isCurrent = idx === request.currentStageIndex;
                const isPassed = idx < request.currentStageIndex;

                return (
                  <div key={idx} className="flex items-center justify-between rounded-xl border border-slate-100 p-3 dark:border-slate-800">
                    <div className="flex items-center gap-3">
                      <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                        isPassed ? 'bg-emerald-600 text-white' : isCurrent ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-500 dark:bg-slate-800'
                      }`}>
                        {idx + 1}
                      </span>
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {stage.name}
                      </span>
                    </div>

                    <span className="text-[11px] text-slate-400">
                      {isPassed ? 'Passed' : isCurrent ? 'Active Stage' : 'Upcoming'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Decision Actions */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
              <T k="ui.approvalsApprovalId.submitReviewDecision" />
            </h3>

            <div className="space-y-3">
              <Textarea
                placeholder={t('ui.approvalsApprovalId.optionalFeedbackComments')}
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />

              <div className="space-y-2 pt-2">
                <Button
                  variant="default"
                  size="sm"
                  className="w-full font-semibold"
                  isLoading={submitMutation.isPending}
                  onClick={() => handleDecision('approve')}
                >
                  ✓ Approve Content
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full text-amber-600 border-amber-300 hover:bg-amber-50 dark:border-amber-800 dark:hover:bg-amber-950/40"
                  isLoading={submitMutation.isPending}
                  onClick={() => handleDecision('changes_requested')}
                >
                  <T k="ui.approvalsApprovalId.requestChanges" />
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  className="w-full"
                  isLoading={submitMutation.isPending}
                  onClick={() => handleDecision('reject')}
                >
                  <T k="ui.approvalsApprovalId.rejectSubmission" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
