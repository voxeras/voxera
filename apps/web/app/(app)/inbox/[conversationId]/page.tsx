'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { useParams } from 'next/navigation';
import { InboxLayout } from '../../../../features/inbox/components/inbox-layout';

export default function ConversationDetailPage() {
  const params = useParams();
  const conversationId = params.conversationId as string;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
          <T k="ui.inboxConversationId.unifiedEngagementInbox" />
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
          <T k="ui.inboxConversationId.viewingConversationTicket" />{' '}{conversationId}
        </p>
      </div>

      <InboxLayout initialConversationId={conversationId} />
    </div>
  );
}
