'use client';

import * as React from 'react';
import { useParams } from 'next/navigation';
import { InboxLayout } from '../../../../features/inbox/components/inbox-layout';

export default function ConversationDetailPage() {
  const params = useParams();
  const conversationId = params.conversationId as string;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-white sm:text-2xl">
          Unified Engagement Inbox
        </h1>
        <p className="text-xs text-slate-500">
          Viewing conversation ticket: {conversationId}
        </p>
      </div>

      <InboxLayout initialConversationId={conversationId} />
    </div>
  );
}
