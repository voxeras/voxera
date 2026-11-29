'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { ApprovalStatusBadge, Button } from '@voxera/ui';
import { apiClient } from '../../lib/api/client';
import { fmt } from '../../lib/i18n/format';

export interface ApprovalCardProps {
  request: any;
  onReview?: (request: any) => void;
}

export function ApprovalCard({ request, onReview }: ApprovalCardProps) {
  const [link, setLink] = React.useState<string | null>(null);
  const contentText = request.contentSnapshot?.text || request.contentItemId?.content?.text || 'Post Content';
  const stageName = request.stages?.[request.currentStageIndex]?.name || `Stage ${request.currentStageIndex + 1}`;

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-card dark:border-slate-800 dark:bg-slate-900">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {stageName}
          </span>
          <ApprovalStatusBadge status={request.status} />
        </div>

        <p className="line-clamp-3 text-xs leading-relaxed text-slate-800 dark:text-slate-200">
          {contentText}
        </p>

        <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-400 dark:border-slate-800">
          <span><T k="ui.approvalsApprovalCard.submitted" />{' '}{fmt.date(request.createdAt)}</span>
          <span><T k="ui.approvalsApprovalCard.version" />{request.contentVersion}</span>
        </div>
      </div>

      <div className="mt-4 space-y-2 pt-2">
        <Button
          variant="outline"
          size="sm"
          className="w-full text-xs font-semibold"
          onClick={() => onReview?.(request)}
        >
          <T k="ui.approvalsApprovalCard.reviewDecide" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="w-full text-xs"
          onClick={async () => {
            const data = await apiClient.post<{ token: string }>(
              `/api/v1/approval-requests/${request._id}/client-link`
            );
            const url = `${window.location.origin}/approve/${data.token}`;
            setLink(url);
            await navigator.clipboard.writeText(url).catch(() => undefined);
          }}
        >
          <T k="ui.approvalsApprovalCard.clientLink" />
        </Button>
        {link ? <p className="break-all text-[11px] text-slate-500">{link}</p> : null}
      </div>
    </div>
  );
}
