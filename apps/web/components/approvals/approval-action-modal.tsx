'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { Dialog, Button, Textarea, RadioGroup } from '@voxera/ui';

export interface ApprovalActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (action: 'approve' | 'reject' | 'changes_requested', comment: string) => void;
  request: any;
  isLoading?: boolean;
}

export function ApprovalActionModal({
  isOpen,
  onClose,
  onSubmit,
  request,
  isLoading = false,
}: ApprovalActionModalProps) {
  const { t } = useI18n();
  const [action, setAction] = React.useState<'approve' | 'reject' | 'changes_requested'>('approve');
  const [comment, setComment] = React.useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(action, comment);
  };

  const actionOptions = [
    { value: 'approve', label: 'Approve & Advance Workflow', description: 'Content meets quality criteria and will proceed to next stage or ready-to-publish state.' },
    { value: 'changes_requested', label: 'Request Revisions', description: 'Send feedback to the author to make edits before re-submitting.' },
    { value: 'reject', label: 'Reject Submission', description: 'Disapprove this content submission entirely.' },
  ];

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={t('ui.approvalActionModal.approvalDecision')}
      description="Review content and submit your official evaluation."
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-2">
        {request && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/40">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <T k="ui.approvalActionModal.contentSnapshotV" />{request.contentVersion})
            </span>
            <p className="mt-1.5 whitespace-pre-wrap text-xs text-slate-800 dark:text-slate-200">
              {request.contentSnapshot?.text || request.contentItemId?.content?.text}
            </p>
          </div>
        )}

        <RadioGroup
          label={t('ui.approvalActionModal.yourDecision')}
          name="approvalAction"
          options={actionOptions}
          value={action}
          onChange={(val) => setAction(val as any)}
        />

        <Textarea
          label={t('ui.approvalActionModal.decisionNotesFeedbackOptional')}
          placeholder={t('ui.approvalActionModal.addCommentsOrInstructionsFor')}
          rows={3}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
          <Button variant="outline" size="sm" type="button" onClick={onClose}>
            <T k="feedback.cancel" />
          </Button>
          <Button
            variant={action === 'reject' ? 'danger' : 'default'}
            size="sm"
            type="submit"
            isLoading={isLoading}
          >
            <T k="ui.approvalActionModal.submitDecision" />
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
