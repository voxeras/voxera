'use client';

import * as React from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@voxera/ui';
import { inboxAutomationApi, type InboxSettings, type KnowledgeArticle } from '../../../../lib/api/inbox-automation';
import { confirmAction, notify } from '../../../../lib/feedback/notify';
import { QueryErrorState } from '../../../../components/feedback/query-error-state';
import { useHasPermission } from '../../../../lib/permissions/use-permission';
import { ChatbotFlows } from '../../../../features/inbox/components/chatbot-flows';
import { useI18n } from '../../../../lib/i18n/provider';
import { T } from '../../../../components/i18n/t';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const errorText = (err: unknown) => (err instanceof Error && err.message ? err.message : 'Something went wrong. Please try again.');
const field = 'rounded-lg border border-line bg-white px-2.5 py-1.5 text-sm dark:bg-slate-900';

function Card({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 rounded-2xl border border-line bg-card p-6">
      <div>
        <h2 className="text-base font-semibold text-ink">{title}</h2>
        {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function SettingsForm({ initial, canEdit }: { initial: InboxSettings; canEdit: boolean }) {
  const { t } = useI18n();
  const client = useQueryClient();
  const [s, setS] = React.useState<InboxSettings>(initial);
  const save = useMutation({
    mutationFn: () => inboxAutomationApi.saveSettings(s),
    onSuccess: () => {
      notify.success('Inbox settings saved.');
      client.invalidateQueries({ queryKey: ['inbox-automation', 'settings'] });
    },
    onError: (err) => notify.error(errorText(err)),
  });
  const hoursFor = (day: number) => s.businessHours.find((h) => h.day === day);
  const setDay = (day: number, patch: Partial<{ start: string; end: string }> | null) => {
    const rest = s.businessHours.filter((h) => h.day !== day);
    setS({ ...s, businessHours: patch === null ? rest : [...rest, { day, start: '09:00', end: '18:00', ...hoursFor(day), ...patch }].sort((a, b) => a.day - b.day) });
  };
  const zones = React.useMemo(() => {
    let list: string[];
    try {
      list = (Intl as unknown as { supportedValuesOf: (k: string) => string[] }).supportedValuesOf('timeZone');
    } catch {
      list = ['Asia/Kolkata', 'Europe/London', 'America/New_York'];
    }
    // Browsers leave "UTC" out of this list; keep it, and whatever is saved, selectable.
    return [...new Set(['UTC', initial.timezone, ...list])];
  }, [initial.timezone]);

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <Card title={t('auto.openingHours')} description="Used for the away message. Outside these hours, direct messages get the away reply.">
        <label className="flex items-center gap-2 text-sm">
          <T k="auto.timeZone" />
          <select className={field} value={s.timezone} onChange={(e) => setS({ ...s, timezone: e.target.value })} disabled={!canEdit}>
            {zones.map((z) => (
              <option key={z}>{z}</option>
            ))}
          </select>
        </label>
        <div className="space-y-2">
          {DAYS.map((name, day) => {
            const h = hoursFor(day);
            return (
              <div key={day} className="flex flex-wrap items-center gap-3 text-sm">
                <label className="flex w-36 items-center gap-2">
                  <input type="checkbox" checked={!!h} disabled={!canEdit} onChange={(e) => setDay(day, e.target.checked ? {} : null)} />
                  {name}
                </label>
                {h ? (
                  <>
                    <input type="time" aria-label={`${name} opens`} className={field} value={h.start} disabled={!canEdit} onChange={(e) => setDay(day, { start: e.target.value })} />
                    <span className="text-slate-400"><T k="auto.to" /></span>
                    <input type="time" aria-label={`${name} closes`} className={field} value={h.end} disabled={!canEdit} onChange={(e) => setDay(day, { end: e.target.value })} />
                  </>
                ) : (
                  <span className="text-slate-400"><T k="auto.closed" /></span>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      <Card title={t('auto.awayMessage')} description="Sent to direct messages outside opening hours, at most once every 12 hours per conversation. Never sent to public comments.">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={s.away.enabled} disabled={!canEdit} onChange={(e) => setS({ ...s, away: { ...s.away, enabled: e.target.checked } })} />
          <T k="auto.sendAway" />
        </label>
        <textarea className={`${field} w-full`} rows={3} maxLength={1000} disabled={!canEdit || !s.away.enabled} value={s.away.text} onChange={(e) => setS({ ...s, away: { ...s.away, text: e.target.value } })} aria-label={t('auto.awayMessage')} />
      </Card>

      <Card title={t('auto.slaTargets')} description="The timer starts at the first unanswered customer message and stops when a person replies. Overdue conversations alert the assignee, or the whole workspace if nobody is assigned.">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={s.sla.enabled} disabled={!canEdit} onChange={(e) => setS({ ...s, sla: { ...s.sla, enabled: e.target.checked } })} />
          <T k="auto.trackSla" />
        </label>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(['urgent', 'high', 'normal', 'low'] as const).map((p) => (
            <label key={p} className="space-y-1 text-sm">
              <span className="capitalize text-slate-500">{p} priority</span>
              <span className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={p === 'urgent' ? 1 : 5}
                  max={10080}
                  className={`${field} w-24`}
                  disabled={!canEdit || !s.sla.enabled}
                  value={s.sla.minutes[p]}
                  onChange={(e) => setS({ ...s, sla: { ...s.sla, minutes: { ...s.sla.minutes, [p]: Number(e.target.value) } } })}
                />
                <T k="auto.min" />
              </span>
            </label>
          ))}
        </div>
      </Card>

      <Card title={t('auto.automatedReplies')} description="Added to every automated public reply and DM so customers know a person didn’t write it.">
        <input className={`${field} w-full max-w-md`} maxLength={80} disabled={!canEdit} value={s.automatedFooter} onChange={(e) => setS({ ...s, automatedFooter: e.target.value })} aria-label={t('auto.footer')} />
      </Card>

      {canEdit && (
        <Button type="submit" isLoading={save.isPending}>
          <T k="auto.saveSettings" />
        </Button>
      )}
    </form>
  );
}

function KnowledgeBase({ canEdit }: { canEdit: boolean }) {
  const { t } = useI18n();
  const client = useQueryClient();
  const list = useQuery({ queryKey: ['inbox-automation', 'knowledge'], queryFn: inboxAutomationApi.listKnowledge });
  const [editing, setEditing] = React.useState<{ id?: string; title: string; body: string; enabled: boolean } | null>(null);
  const refresh = () => client.invalidateQueries({ queryKey: ['inbox-automation', 'knowledge'] });
  const save = useMutation({
    mutationFn: () => (editing!.id ? inboxAutomationApi.updateKnowledge(editing!.id, editing!) : inboxAutomationApi.createKnowledge(editing!)),
    onSuccess: () => {
      notify.success('Article saved.');
      setEditing(null);
      refresh();
    },
    onError: (err) => notify.error(errorText(err)),
  });
  const remove = useMutation({ mutationFn: (id: string) => inboxAutomationApi.deleteKnowledge(id), onSuccess: refresh, onError: (err) => notify.error(errorText(err)) });

  return (
    <Card title={t('auto.knowledge')} description="Answers the AI may use with the “Answer from the knowledge base” automation. Write them as you’d answer a customer. The AI won’t answer anything these don’t cover.">
      {list.isError ? (
        <QueryErrorState error={list.error} what="the knowledge base" onRetry={() => list.refetch()} />
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {(list.data || []).map((a: KnowledgeArticle) => (
            <li key={a._id} className="flex items-start justify-between gap-3 p-3 text-sm">
              <div className="min-w-0">
                <p className="font-medium">
                  <T k={a.title} /> {!a.enabled && <span className="text-xs text-slate-400">(off)</span>}
                </p>
                <p className="line-clamp-2 text-slate-500">{a.body}</p>
              </div>
              {canEdit && (
                <div className="flex shrink-0 gap-2">
                  <Button size="sm" variant="ghost" onClick={() => setEditing({ id: a._id, title: a.title, body: a.body, enabled: a.enabled })}>
                    <T k="common.edit" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-red-600"
                    onClick={async () => (await confirmAction({ message: `Delete “${a.title}”?`, destructive: true })) && remove.mutate(a._id)}
                  >
                    <T k="common.delete" />
                  </Button>
                </div>
              )}
            </li>
          ))}
          {!list.isLoading && (list.data || []).length === 0 && <li className="p-6 text-center text-sm text-slate-500"><T k="auto.noArticles" /></li>}
        </ul>
      )}
      {canEdit &&
        (editing ? (
          <form
            className="space-y-2 rounded-xl border border-line p-4"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate();
            }}
          >
            <input className={`${field} w-full`} placeholder={t('auto.articleTitlePlaceholder')} required minLength={2} maxLength={160} value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} aria-label={t('auto.articleTitle')} />
            <textarea className={`${field} w-full`} rows={5} required minLength={2} maxLength={8000} value={editing.body} onChange={(e) => setEditing({ ...editing, body: e.target.value })} aria-label={t('auto.articleText')} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={editing.enabled} onChange={(e) => setEditing({ ...editing, enabled: e.target.checked })} /> <T k="auto.letAi" />
            </label>
            <div className="flex gap-2">
              <Button type="submit" size="sm" isLoading={save.isPending}>
                <T k="auto.saveArticle" />
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(null)}>
                <T k="feedback.cancel" />
              </Button>
            </div>
          </form>
        ) : (
          <Button variant="outline" size="sm" onClick={() => setEditing({ title: '', body: '', enabled: true })}>
            + Add article
          </Button>
        ))}
    </Card>
  );
}

export default function InboxAutomationPage() {
  const { t } = useI18n();
  const canEdit = useHasPermission('inbox:update');
  const settings = useQuery({ queryKey: ['inbox-automation', 'settings'], queryFn: inboxAutomationApi.getSettings });
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Link href="/inbox" className="text-sm text-slate-500 hover:text-ink">
          ← Inbox
        </Link>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink"><T k="auto.title" /></h1>
        <p className="mt-1 text-sm text-slate-500">
          Opening hours, away messages, reply-time targets and the AI knowledge base. Routing, auto-replies and AI answers are rules in{' '}
          <Link href="/automations" className="font-medium text-indigo-600 underline">
            <T k="auto.automations" />
          </Link>{' '}
          (trigger: new inbox message).
        </p>
      </div>
      {settings.isLoading ? (
        <p className="text-sm text-slate-500"><T k="auto.loading" /></p>
      ) : settings.isError ? (
        <QueryErrorState error={settings.error} what="inbox settings" onRetry={() => settings.refetch()} />
      ) : (
        <SettingsForm initial={settings.data!} canEdit={canEdit} />
      )}
      <Card title={t('bot.title')} description={t('bot.description')}>
        <ChatbotFlows canEdit={canEdit} />
      </Card>
      <KnowledgeBase canEdit={canEdit} />
    </div>
  );
}
