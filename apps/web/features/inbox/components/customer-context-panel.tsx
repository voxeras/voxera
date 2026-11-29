'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { Avatar, Badge, Button, Input, Select } from '@voxera/ui';
import { useUpdateConversation } from '../hooks/use-inbox';
import { inboxApi } from '../../../lib/api/inbox';
import type {
  InboxConversation,
  ConversationStatus,
  ConversationPriority,
  InboxContact,
} from '../types/inbox.types';
import { notify } from '@/lib/feedback/notify';
import { CrmPanel } from './crm-panel';

export interface CustomerContextPanelProps {
  conversation: InboxConversation;
  onClose?: () => void;
}

export function CustomerContextPanel({
  conversation,
  onClose,
}: CustomerContextPanelProps) {
  const { t } = useI18n();
  const updateMutation = useUpdateConversation();
  const { customer } = conversation;
  const [stage, setStage] = React.useState<InboxContact['stage']>('open');
  const [company, setCompany] = React.useState('');
  const [tags, setTags] = React.useState((customer.tags || []).join(', '));
  const [notes, setNotes] = React.useState((customer.notes || []).join('\n'));
  const [savingContact, setSavingContact] = React.useState(false);
  const [contactError, setContactError] = React.useState<string | null>(null);
  const [cases, setCases] = React.useState<InboxContact['cases']>([]);

  React.useEffect(() => {
    setTags((customer.tags || []).join(', '));
    setNotes((customer.notes || []).join('\n'));
    inboxApi
      .listContacts()
      .then((contacts) => {
        const match = contacts.find((contact) => contact.id === customer.id);
        if (!match) return;
        setStage(match.stage || 'open');
        setCompany(match.company || '');
        setTags((match.tags || []).join(', '));
        setNotes((match.notes || []).join('\n'));
        setCases(match.cases || []);
      })
      .catch(() => undefined);
  }, [customer.id, customer.tags, customer.notes]);

  const handleStatusChange = async (status: ConversationStatus) => {
    try {
      await updateMutation.mutateAsync({
        conversationId: conversation.id,
        data: { status },
      });
    } catch (err: any) {
      notify.error(err.message || 'Failed to update status');
    }
  };

  const handlePriorityChange = async (priority: ConversationPriority) => {
    try {
      await updateMutation.mutateAsync({
        conversationId: conversation.id,
        data: { priority },
      });
    } catch (err: any) {
      notify.error(err.message || 'Failed to update priority');
    }
  };

  const saveContact = async () => {
    setSavingContact(true);
    setContactError(null);
    try {
      await inboxApi.updateContact(customer.id, {
        stage,
        company: company.trim() || null,
        tags: tags
          .split(',')
          .map((tag) => tag.trim())
          .filter(Boolean),
        notes: notes.trim()
          ? notes
              .split('\n')
              .map((line) => line.trim())
              .filter(Boolean)
          : [],
      });
    } catch (err: any) {
      setContactError(err.message || 'Those contact fields were not saved.');
    } finally {
      setSavingContact(false);
    }
  };

  return (
    <div className="flex h-full flex-col space-y-6 overflow-y-auto bg-white p-5 dark:bg-slate-900">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          <T k="ui.customerContextPanel.customerTicketInfo" />
        </h3>
        {onClose && (
          <Button variant="ghost" size="sm" onClick={onClose} className="text-xs lg:hidden">
            ✕
          </Button>
        )}
      </div>

      <div className="flex items-center gap-3.5">
        <Avatar name={customer.name} src={customer.avatar} size="lg" />
        <div className="min-w-0">
          <h4 className="truncate text-sm font-bold text-slate-900 dark:text-white">
            {customer.name}
          </h4>
          <span className="block truncate font-mono text-xs text-slate-400">{customer.handle}</span>
          {customer.email ? (
            <span className="block truncate text-xs text-slate-400">{customer.email}</span>
          ) : null}
        </div>
      </div>

      <div className="space-y-3 rounded-2xl bg-slate-50 p-4 dark:bg-slate-950/40">
        <Select
          label={t('ui.customerContextPanel.conversationStatus')}
          value={conversation.status}
          onChange={(e: any) => handleStatusChange(e.target.value as ConversationStatus)}
          options={[
            { value: 'open', label: 'Open' },
            { value: 'pending', label: 'Pending / Waiting' },
            { value: 'resolved', label: 'Resolved' },
            { value: 'closed', label: 'Closed' },
          ]}
        />

        <Select
          label={t('ui.componentsActionSelector.priority')}
          value={conversation.priority}
          onChange={(e: any) => handlePriorityChange(e.target.value as ConversationPriority)}
          options={[
            { value: 'low', label: 'Low' },
            { value: 'medium', label: 'Medium' },
            { value: 'high', label: 'High' },
            { value: 'urgent', label: 'Urgent' },
          ]}
        />
      </div>

      <div className="space-y-3">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
          <T k="ui.customerContextPanel.contactCrm" />
        </span>
        <Select
          label={t('ui.inboxContacts.stage')}
          value={stage || 'open'}
          onChange={(e: any) => setStage(e.target.value as InboxContact['stage'])}
          options={[
            { value: 'open', label: 'Open' },
            { value: 'pending', label: 'Pending' },
            { value: 'waiting', label: 'Waiting' },
            { value: 'resolved', label: 'Resolved' },
          ]}
        />
        <Input label={t('crm.company')} value={company} onChange={(e) => setCompany(e.target.value)} />
        <Input
          label={t('ui.inboxContacts.tags')}
          value={tags}
          onChange={(e) => setTags(e.target.value)}
          placeholder={t('ui.inboxContacts.vipPress')}
        />
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
          <T k="ui.contentContentId.notes" />
          <textarea
            className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm dark:border-slate-700 dark:bg-slate-950"
            rows={4}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t('ui.customerContextPanel.oneNotePerLine')}
          />
        </label>
        {contactError ? <p className="text-xs text-rose-600">{contactError}</p> : null}
        <Button size="sm" onClick={saveContact} isLoading={savingContact}>
          <T k="ui.customerContextPanel.saveContact" />
        </Button>
      </div>

      <div className="space-y-2">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
          <T k="ui.customerContextPanel.tagsAttributes" />
        </span>
        <div className="flex flex-wrap gap-1.5">
          {(tags
            .split(',')
            .map((tag) => tag.trim())
            .filter(Boolean).length
            ? tags
                .split(',')
                .map((tag) => tag.trim())
                .filter(Boolean)
            : customer.tags || []
          ).map((tag) => (
            <Badge key={tag} variant="outline" size="sm">
              {tag}
            </Badge>
          ))}
        </div>
      </div>

      <CrmPanel conversationId={conversation.id} />

      {cases && cases.length > 0 ? (
        <div className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            <T k="ui.inboxContacts.openCases" />
          </span>
          <div className="space-y-1.5">
            {cases.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
              >
                <div className="font-semibold capitalize">
                  {item.status} · {item.priority}
                </div>
                <div className="mt-1 line-clamp-2">{item.lastMessageText}</div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
