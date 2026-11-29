'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import Link from 'next/link';
import { inboxApi } from '../../../../lib/api/inbox';
import type { InboxContact } from '../../../../features/inbox/types/inbox.types';
import { Button, EmptyState, Input, Spinner } from '@voxera/ui';
import { fmt } from '../../../../lib/i18n/format';

export default function InboxContactsPage() {
  const { t } = useI18n();
  const [contacts, setContacts] = React.useState<InboxContact[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [tags, setTags] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [stage, setStage] = React.useState<InboxContact['stage']>('open');
  const [company, setCompany] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  const load = React.useCallback(() => {
    setLoading(true);
    inboxApi
      .listContacts()
      .then(setContacts)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const selected = contacts.find((contact) => contact.id === selectedId) || null;

  React.useEffect(() => {
    if (!selected) return;
    setTags(selected.tags.join(', '));
    setNotes(selected.notes.join('\n'));
    setStage(selected.stage || 'open');
    setCompany(selected.company || '');
    setEmail(selected.email || '');
  }, [selected]);

  const save = async () => {
    if (!selected) return;
    setSaving(true);
    setError(null);
    try {
      await inboxApi.updateContact(selected.id, {
        stage,
        company: company.trim() || null,
        email: email.trim() || null,
        tags: tags
          .split(',')
          .map((tag) => tag.trim())
          .filter(Boolean),
        notes: notes.trim() ? notes.split('\n').map((line) => line.trim()).filter(Boolean) : [],
      });
      await load();
    } catch (err: any) {
      setError(err.message || 'Those notes were not saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/inbox" className="text-sm text-slate-500 hover:text-slate-700 dark:hover:text-slate-300">
            ← Inbox
          </Link>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 dark:text-white"><T k="nav.contacts" /></h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            <T k="ui.inboxContacts.peopleWhoAlreadyWroteIn" />
          </p>
        </div>
      </div>

      {error ? <p className="text-sm text-rose-600">{error}</p> : null}

      {loading ? (
        <div className="flex h-48 items-center justify-center">
          <Spinner size="md" color="primary" />
        </div>
      ) : contacts.length === 0 ? (
        <EmptyState title={t('ui.inboxContacts.noContactsYet')} description="Contacts appear after a conversation lands in the inbox." />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
          <div className="space-y-3">
            {contacts.map((contact) => (
              <button
                key={contact.id}
                type="button"
                onClick={() => setSelectedId(contact.id)}
                className={`w-full rounded-2xl border p-5 text-left shadow-xs ${
                  selectedId === contact.id
                    ? 'border-slate-900 dark:border-white'
                    : 'border-slate-200 dark:border-slate-800'
                } bg-white dark:bg-slate-900`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{contact.name}</h3>
                  <span className="text-xs text-slate-400">
                    {contact.stage || 'open'} · {contact.openCount} open
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">@{contact.handle}</p>
                <p className="mt-2 text-xs text-slate-400">
                  <T k="ui.inboxContacts.lastMessage" />{' '}{fmt.dateTime(contact.lastMessageAt)}
                </p>
                {contact.tags.length > 0 ? (
                  <p className="mt-2 text-xs text-slate-500">{contact.tags.join(' · ')}</p>
                ) : null}
              </button>
            ))}
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            {selected ? (
              <div className="space-y-4">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">{selected.name}</h2>
                  <p className="text-xs text-slate-500">@{selected.handle}</p>
                </div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  <T k="ui.inboxContacts.stage" />
                  <select
                    value={stage}
                    onChange={(event) => setStage(event.target.value as InboxContact['stage'])}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="open"><T k="ui.inboxContacts.open" /></option>
                    <option value="pending"><T k="ui.inboxContacts.pending" /></option>
                    <option value="waiting"><T k="ui.inboxContacts.waiting" /></option>
                    <option value="resolved"><T k="ui.inboxContacts.resolved" /></option>
                  </select>
                </label>
                <Input label={t('crm.company')} value={company} onChange={(event) => setCompany(event.target.value)} fullWidth />
                <Input label={t('auth.email')} value={email} onChange={(event) => setEmail(event.target.value)} placeholder={t('ui.inboxContacts.neededForHubspot')} fullWidth />
                <Input label={t('ui.inboxContacts.tags')} value={tags} onChange={(event) => setTags(event.target.value)} placeholder={t('ui.inboxContacts.vipPress')} fullWidth />
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  <T k="ui.contentContentId.notes" />
                  <textarea
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    rows={5}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </label>
                <Button size="sm" onClick={save} disabled={saving}>
                  {saving ? 'Saving' : 'Save'}
                </Button>
                {selected.cases && selected.cases.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-slate-500"><T k="ui.inboxContacts.openCases" /></p>
                    {selected.cases.map((item) => (
                      <Link key={item.id} href={`/inbox/${item.id}`} className="block text-xs text-slate-500">
                        {item.status} · {item.priority}
                        {item.dueAt ? ` · due ${fmt.date(item.dueAt)}` : ''}
                      </Link>
                    ))}
                  </div>
                ) : (
                  <Link href={`/inbox/${selected.conversationId}`} className="block text-xs text-slate-500">
                    <T k="ui.inboxContacts.openLatestConversation" />
                  </Link>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-500"><T k="ui.inboxContacts.selectAContactToEdit" /></p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
