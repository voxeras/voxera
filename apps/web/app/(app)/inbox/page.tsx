'use client';

import { T } from '../../../components/i18n/t';

import * as React from 'react';
import Link from 'next/link';
import { InboxLayout } from '../../../features/inbox/components/inbox-layout';
import { Button } from '@voxera/ui';

export default function InboxPage() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            <T k="pages.inbox" />
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            <T k="ui.inbox.realTimeDirectMessagesComments" />
          </p>
        </div>

        <div className="flex gap-2">
          <Link href="/inbox/contacts">
            <Button variant="outline" size="sm" className="text-xs">
              <T k="nav.contacts" />
            </Button>
          </Link>
          <Link href="/inbox/automation">
            <Button variant="outline" size="sm" className="text-xs">
              <T k="ui.inbox.automation" />
            </Button>
          </Link>
          <Link href="/social">
            <Button variant="outline" size="sm" className="text-xs">
              <T k="ui.inbox.manageChannels" />
            </Button>
          </Link>
        </div>
      </div>

      <InboxLayout />
    </div>
  );
}
