'use client';

import * as React from 'react';
import Link from 'next/link';
import { InboxLayout } from '../../../features/inbox/components/inbox-layout';
import { Button } from '@voxera/ui';

export default function InboxPage() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-white sm:text-2xl">
            Unified Engagement Inbox
          </h1>
          <p className="text-xs text-slate-500">
            Real-time direct messages, comments, mentions, and customer inquiries across all social channels.
          </p>
        </div>

        <Link href="/app/inbox/saved">
          <Button variant="outline" size="sm" className="text-xs">
            Saved Responses
          </Button>
        </Link>
      </div>

      <InboxLayout />
    </div>
  );
}
