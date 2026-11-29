'use client';

import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { ConversationList } from './conversation-list';
import { ConversationThread } from './conversation-thread';
import { CustomerContextPanel } from './customer-context-panel';
import { InboxFilterBar } from './inbox-filter-bar';
import { useConversations } from '../hooks/use-inbox';
import type { InboxConversation } from '../types/inbox.types';
import { EmptyState } from '@voxera/ui';
import { planUpgradeMessage } from '../../../lib/billing/plan-error';
import { inboxApi } from '../../../lib/api/inbox';
import { useQueryClient } from '@tanstack/react-query';
import { useTenantStore } from '../../../lib/tenant/tenant-store';
import { useWorkspaceMembers } from '../../../lib/query/hooks/use-workspaces';
import { EMPTY_LIST } from '@/lib/query/empty';

export function InboxLayout({ initialConversationId }: { initialConversationId?: string }) {
  const { t } = useI18n();
  const [status, setStatus] = React.useState('all');
  const [provider, setProvider] = React.useState('all');
  const [priority, setPriority] = React.useState('all');
  const [search, setSearch] = React.useState('');

  const { data: conversations = EMPTY_LIST, isLoading, isError, error } = useConversations({
    status: status !== 'all' ? status : undefined,
    provider: provider !== 'all' ? provider : undefined,
    priority: priority !== 'all' ? priority : undefined,
    search: search || undefined,
  });

  const [selectedConversation, setSelectedConversation] =
    React.useState<InboxConversation | null>(null);
  const [showMobileDetails, setShowMobileDetails] = React.useState(false);
  const [checkedIds, setCheckedIds] = React.useState<string[]>([]);
  const [bulkNote, setBulkNote] = React.useState<string | null>(null);
  const queryClient = useQueryClient();
  const workspaceId = useTenantStore((state) => state.activeWorkspace?._id || '');
  const orgId = useTenantStore((state) => state.activeOrganization?._id || '');
  const { data: members = EMPTY_LIST } = useWorkspaceMembers(workspaceId);

  React.useEffect(() => {
    if (conversations.length > 0 && !selectedConversation) {
      if (initialConversationId) {
        const found = conversations.find((c: InboxConversation) => c.id === initialConversationId);
        if (found) setSelectedConversation(found);
        else setSelectedConversation(conversations[0]);
      } else {
        setSelectedConversation(conversations[0]);
      }
    }
  }, [conversations, initialConversationId, selectedConversation]);

  if (isError) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
        {planUpgradeMessage(error, 'Could not load the inbox.')}
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-140px)] overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
      {/* Panel 1: Conversation List (Left Panel) */}
      <div
        className={`flex flex-col w-full md:w-80 lg:w-96 border-r border-slate-200 dark:border-slate-800 ${
          selectedConversation ? 'hidden md:flex' : 'flex'
        }`}
      >
        <InboxFilterBar
          status={status}
          onStatusChange={setStatus}
          provider={provider}
          onProviderChange={setProvider}
          priority={priority}
          onPriorityChange={setPriority}
          search={search}
          onSearchChange={setSearch}
        />
        <ConversationList
          conversations={conversations}
          selectedId={selectedConversation?.id}
          checkedIds={checkedIds}
          onToggleCheck={(id) =>
            setCheckedIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))
          }
          members={members as Array<{ userId: string; firstName?: string; lastName?: string; email?: string }>}
          bulkNote={bulkNote}
          onBulk={(action) => {
            setBulkNote(null);
            inboxApi
              .bulkUpdate({ ids: checkedIds, ...action })
              .then(async (result) => {
                const failed = result.failed?.length || 0;
                setBulkNote(
                  failed
                    ? `${result.updated.length} updated. ${failed} could not be changed.`
                    : `${result.updated.length} updated.`
                );
                setCheckedIds([]);
                await queryClient.invalidateQueries({
                  queryKey: ['organizations', orgId, 'workspaces', workspaceId, 'inbox'],
                });
              })
              .catch((err) => setBulkNote(err instanceof Error ? err.message : 'Those threads could not be updated.'));
          }}
          onSelect={(conv) => {
            setSelectedConversation(conv);
            setShowMobileDetails(false);
          }}
          isLoading={isLoading}
        />
      </div>

      {/* Panel 2: Conversation Thread (Center Panel) */}
      <div
        className={`flex-1 flex-col ${
          selectedConversation && !showMobileDetails ? 'flex' : 'hidden md:flex'
        }`}
      >
        {selectedConversation ? (
          <div className="flex flex-col h-full">
            <div className="md:hidden p-2 border-b border-slate-100 dark:border-slate-800">
              <button
                onClick={() => setSelectedConversation(null)}
                className="text-xs font-semibold text-primary-600 dark:text-primary-400"
              >
                ← Back to inbox
              </button>
            </div>
            <ConversationThread
              conversation={selectedConversation}
              onOpenCustomerDetails={() => setShowMobileDetails(true)}
            />
          </div>
        ) : (
          <div className="flex h-full items-center justify-center p-8">
            <EmptyState
              title={t('ui.componentsInboxLayout.noConversationSelected')}
              description="Choose a customer message from the list on the left to start replying."
            />
          </div>
        )}
      </div>

      {/* Panel 3: Customer Context & Actions (Right Panel) */}
      {selectedConversation && (
        <div
          className={`w-full lg:w-80 border-l border-slate-200 dark:border-slate-800 ${
            showMobileDetails ? 'flex' : 'hidden lg:flex'
          }`}
        >
          <CustomerContextPanel
            conversation={selectedConversation}
            onClose={() => setShowMobileDetails(false)}
          />
        </div>
      )}
    </div>
  );
}
