'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@voxera/ui';
import { inboxAutomationApi, type ChatbotFlow, type ChatbotStep, type FlowSimulation } from '../../../lib/api/inbox-automation';
import { notify } from '../../../lib/feedback/notify';
import { useI18n } from '../../../lib/i18n/provider';
import { T } from '../../../components/i18n/t';

const STEP_TYPES: ChatbotStep['type'][] = ['message', 'question', 'collect', 'branch', 'lookup', 'handoff', 'end'];
const FIELDS = ['email', 'phone', 'name', 'order', 'text'] as const;
const INTENTS = ['question', 'complaint', 'purchase_intent', 'praise', 'spam', 'other'];
const NETWORKS = ['facebook', 'instagram', 'x', 'linkedin', 'whatsapp', 'telegram'];

const errorText = (err: unknown) => (err instanceof Error && err.message ? err.message : 'Something went wrong. Please try again.');
const input = 'w-full rounded-lg border border-line bg-white px-2 py-1.5 text-sm dark:bg-slate-900';

/** A ready-made lead flow, so a new flow starts from something that works. */
export function leadTemplate(): ChatbotFlow {
  return {
    name: 'Lead qualification',
    enabled: false,
    trigger: { type: 'keyword', keywords: ['price', 'pricing', 'demo', 'quote'], providers: [] },
    timeoutMinutes: 60,
    startStepId: 'hello',
    steps: [
      { id: 'hello', type: 'message', text: 'Hi! Thanks for getting in touch.', next: 'topic' },
      { id: 'topic', type: 'question', text: 'What can we help with?', options: [{ label: 'Pricing', next: 'email' }, { label: 'Book a demo', next: 'email' }, { label: 'Something else', next: 'human' }] },
      { id: 'email', type: 'collect', text: 'What’s the best email to reach you?', field: 'email', next: 'lookup' },
      { id: 'lookup', type: 'lookup', foundNext: 'known', notFoundNext: 'human' },
      { id: 'known', type: 'message', text: 'Good to hear from you again, {name}.', next: 'human' },
      { id: 'human', type: 'handoff', text: 'Thanks! Someone from our team will reply here shortly.', tag: 'lead' },
    ],
  };
}

function emptyFlow(): ChatbotFlow {
  return {
    name: '',
    enabled: false,
    trigger: { type: 'keyword', keywords: [], providers: [] },
    timeoutMinutes: 60,
    startStepId: 'step1',
    steps: [{ id: 'step1', type: 'message', text: '', next: null }],
  };
}

function blankStep(type: ChatbotStep['type'], id: string): ChatbotStep {
  switch (type) {
    case 'message':
      return { id, type, text: '', next: null };
    case 'question':
      return { id, type, text: '', options: [{ label: '', next: null }, { label: '', next: null }] };
    case 'collect':
      return { id, type, text: '', field: 'email', next: null };
    case 'branch':
      return { id, type, routes: [{ intent: 'complaint', next: null }], defaultNext: null };
    case 'lookup':
      return { id, type, foundNext: null, notFoundNext: null };
    case 'handoff':
      return { id, type, text: '', tag: null };
    case 'end':
      return { id, type, text: '' };
  }
}

function nextFreeId(steps: ChatbotStep[]) {
  for (let i = steps.length + 1; ; i++) if (!steps.some((s) => s.id === `step${i}`)) return `step${i}`;
}

function NextSelect({ value, steps, self, onChange, label }: { value: string | null; steps: ChatbotStep[]; self: string; onChange: (v: string | null) => void; label: string }) {
  const { t } = useI18n();
  return (
    <label className="block text-xs text-slate-500">
      {label}
      <select className={input} value={value || ''} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">{t('bot.finish')}</option>
        {steps
          .filter((s) => s.id !== self)
          .map((s) => (
            <option key={s.id} value={s.id}>
              {s.id} · {t(`bot.type.${s.type}`)}
            </option>
          ))}
      </select>
    </label>
  );
}

function StepCard({ step, steps, onChange, onRemove }: { step: ChatbotStep; steps: ChatbotStep[]; onChange: (s: ChatbotStep) => void; onRemove: () => void }) {
  const { t } = useI18n();
  const hasText = step.type !== 'branch' && step.type !== 'lookup';
  return (
    <li className="space-y-2 rounded-xl border border-line p-3">
      <div className="flex flex-wrap items-end gap-2">
        <span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-xs dark:bg-slate-800">{step.id}</span>
        <label className="text-xs text-slate-500">
          <T k="bot.stepType" />
          <select className={input} value={step.type} onChange={(e) => onChange(blankStep(e.target.value as ChatbotStep['type'], step.id))}>
            {STEP_TYPES.map((ty) => (
              <option key={ty} value={ty}>
                {t(`bot.type.${ty}`)}
              </option>
            ))}
          </select>
        </label>
        <Button size="sm" variant="ghost" className="ml-auto" onClick={onRemove} disabled={steps.length <= 1}>
          <T k="bot.removeStep" />
        </Button>
      </div>
      {hasText ? (
        <label className="block text-xs text-slate-500">
          <T k="bot.text" />
          <textarea className={input} rows={2} maxLength={1000} value={(step as { text: string }).text} onChange={(e) => onChange({ ...step, text: e.target.value } as ChatbotStep)} />
        </label>
      ) : null}
      {step.type === 'message' || step.type === 'collect' ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {step.type === 'collect' ? (
            <label className="block text-xs text-slate-500">
              <T k="bot.field" />
              <select className={input} value={step.field} onChange={(e) => onChange({ ...step, field: e.target.value as (typeof FIELDS)[number] })}>
                {FIELDS.map((f) => (
                  <option key={f} value={f}>
                    {t(`bot.field.${f}`)}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <NextSelect label={t('bot.then')} value={step.next} steps={steps} self={step.id} onChange={(next) => onChange({ ...step, next })} />
        </div>
      ) : null}
      {step.type === 'question' ? (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-500">
            <T k="bot.options" />
          </p>
          {step.options.map((o, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <input className={input} aria-label={t('bot.option')} maxLength={80} value={o.label} onChange={(e) => onChange({ ...step, options: step.options.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} />
              <NextSelect label="" value={o.next} steps={steps} self={step.id} onChange={(next) => onChange({ ...step, options: step.options.map((x, j) => (j === i ? { ...x, next } : x)) })} />
              <Button size="sm" variant="ghost" disabled={step.options.length <= 2} onClick={() => onChange({ ...step, options: step.options.filter((_, j) => j !== i) })} aria-label={t('common.remove')}>
                ✕
              </Button>
            </div>
          ))}
          <Button size="sm" variant="outline" disabled={step.options.length >= 10} onClick={() => onChange({ ...step, options: [...step.options, { label: '', next: null }] })}>
            <T k="bot.addOption" />
          </Button>
        </div>
      ) : null}
      {step.type === 'branch' ? (
        <div className="space-y-2">
          {step.routes.map((r, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <label className="block text-xs text-slate-500">
                <T k="bot.whenIntent" />
                <select className={input} value={r.intent} onChange={(e) => onChange({ ...step, routes: step.routes.map((x, j) => (j === i ? { ...x, intent: e.target.value } : x)) })}>
                  {INTENTS.map((intent) => (
                    <option key={intent} value={intent}>
                      {intent.replace('_', ' ')}
                    </option>
                  ))}
                </select>
              </label>
              <NextSelect label={t('bot.then')} value={r.next} steps={steps} self={step.id} onChange={(next) => onChange({ ...step, routes: step.routes.map((x, j) => (j === i ? { ...x, next } : x)) })} />
              <Button size="sm" variant="ghost" onClick={() => onChange({ ...step, routes: step.routes.filter((_, j) => j !== i) })} aria-label={t('common.remove')}>
                ✕
              </Button>
            </div>
          ))}
          <Button size="sm" variant="outline" disabled={step.routes.length >= INTENTS.length} onClick={() => onChange({ ...step, routes: [...step.routes, { intent: 'question', next: null }] })}>
            <T k="bot.addOption" />
          </Button>
          <NextSelect label={t('bot.otherwise')} value={step.defaultNext} steps={steps} self={step.id} onChange={(defaultNext) => onChange({ ...step, defaultNext })} />
        </div>
      ) : null}
      {step.type === 'lookup' ? (
        <div className="grid gap-2 sm:grid-cols-2">
          <NextSelect label={t('bot.ifFound')} value={step.foundNext} steps={steps} self={step.id} onChange={(foundNext) => onChange({ ...step, foundNext })} />
          <NextSelect label={t('bot.ifNotFound')} value={step.notFoundNext} steps={steps} self={step.id} onChange={(notFoundNext) => onChange({ ...step, notFoundNext })} />
        </div>
      ) : null}
      {step.type === 'handoff' ? (
        <label className="block text-xs text-slate-500">
          <T k="bot.tag" />
          <input className={input} maxLength={40} value={step.tag || ''} onChange={(e) => onChange({ ...step, tag: e.target.value.trim() ? e.target.value : null })} />
        </label>
      ) : null}
    </li>
  );
}

function Simulator({ flow }: { flow: ChatbotFlow }) {
  const { t } = useI18n();
  const [messages, setMessages] = React.useState('price\n1\nravi@example.com');
  const [buttons, setButtons] = React.useState(false);
  const run = useMutation({
    mutationFn: () => inboxAutomationApi.simulateFlow({ ...flow, name: flow.name || 'Preview' }, messages.split('\n').map((m) => m.trim()).filter(Boolean), buttons),
    onError: (err) => notify.error(errorText(err)),
  });
  const result: FlowSimulation | undefined = run.data;
  return (
    <div className="space-y-2 rounded-xl border border-dashed border-line p-3">
      <p className="text-xs font-semibold text-slate-500">
        <T k="bot.test" />
      </p>
      <textarea className={input} rows={3} value={messages} onChange={(e) => setMessages(e.target.value)} aria-label={t('bot.testHint')} />
      <p className="text-[11px] text-slate-500">
        <T k="bot.testHint" />
      </p>
      <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
        <input type="checkbox" checked={buttons} onChange={(e) => setButtons(e.target.checked)} />
        <T k="bot.asMessenger" />
      </label>
      <Button size="sm" variant="outline" isLoading={run.isPending} onClick={() => run.mutate()}>
        <T k="bot.run" />
      </Button>
      {result ? (
        <div className="space-y-1.5 text-xs">
          {result.transcript.map((m, i) => (
            <p key={i} className={`whitespace-pre-wrap rounded-lg p-2 ${m.from === 'bot' ? 'bg-indigo-50 dark:bg-indigo-950/40' : 'bg-slate-100 dark:bg-slate-800'}`}>
              <span className="font-semibold">{m.from === 'bot' ? t('bot.bot') : t('bot.customer')}:</span> {m.text}
              {m.quickReplies?.length ? (
                <span className="mt-1.5 flex flex-wrap gap-1">
                  {m.quickReplies.map((q) => (
                    <span key={q} className="rounded-full border border-indigo-300 bg-white px-2 py-0.5 text-[11px] text-indigo-700 dark:bg-slate-900">
                      {q}
                    </span>
                  ))}
                </span>
              ) : null}
            </p>
          ))}
          <p className="text-slate-500">
            {t('bot.result', { status: result.status })}
            {result.handoffReason ? ` · ${result.handoffReason}` : ''}
            {Object.keys(result.vars).length ? ` · ${Object.entries(result.vars).map(([k, v]) => `${k}: ${v}`).join(', ')}` : ''}
          </p>
        </div>
      ) : null}
    </div>
  );
}

function FlowEditor({ initial, onClose }: { initial: ChatbotFlow & { _id?: string }; onClose: () => void }) {
  const { t } = useI18n();
  const client = useQueryClient();
  const [flow, setFlow] = React.useState<ChatbotFlow & { _id?: string }>(initial);
  const [keywords, setKeywords] = React.useState(initial.trigger.keywords.join(', '));
  const withKeywords = (): ChatbotFlow => ({
    ...flow,
    trigger: { ...flow.trigger, keywords: keywords.split(',').map((k) => k.trim()).filter(Boolean) },
  });
  const save = useMutation({
    mutationFn: () => (flow._id ? inboxAutomationApi.updateFlow(flow._id, withKeywords()) : inboxAutomationApi.createFlow(withKeywords())),
    onSuccess: () => {
      notify.success(t('bot.saved'));
      client.invalidateQueries({ queryKey: ['inbox-automation', 'flows'] });
      onClose();
    },
    onError: (err) => notify.error(errorText(err)),
  });
  const setStep = (i: number, s: ChatbotStep) => setFlow((f) => ({ ...f, steps: f.steps.map((x, j) => (j === i ? s : x)) }));
  const removeStep = (i: number) =>
    setFlow((f) => {
      const gone = f.steps[i]!.id;
      const steps = f.steps.filter((_, j) => j !== i);
      return { ...f, steps, startStepId: f.startStepId === gone ? steps[0]!.id : f.startStepId };
    });

  return (
    <div className="space-y-4 rounded-2xl border border-indigo-200 p-4 dark:border-indigo-900">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs text-slate-500">
          <T k="bot.name" />
          <input className={input} maxLength={80} value={flow.name} onChange={(e) => setFlow({ ...flow, name: e.target.value })} />
        </label>
        <label className="flex items-center gap-2 self-end text-sm">
          <input type="checkbox" checked={flow.enabled} onChange={(e) => setFlow({ ...flow, enabled: e.target.checked })} />
          <T k="bot.enabled" />
        </label>
        <label className="block text-xs text-slate-500">
          <T k="bot.trigger" />
          <select className={input} value={flow.trigger.type} onChange={(e) => setFlow({ ...flow, trigger: { ...flow.trigger, type: e.target.value as 'keyword' | 'new_conversation' } })}>
            <option value="keyword">{t('bot.triggerKeyword')}</option>
            <option value="new_conversation">{t('bot.triggerNew')}</option>
          </select>
        </label>
        {flow.trigger.type === 'keyword' ? (
          <label className="block text-xs text-slate-500">
            <T k="bot.keywords" />
            <input className={input} value={keywords} onChange={(e) => setKeywords(e.target.value)} />
          </label>
        ) : (
          <span />
        )}
        <fieldset className="text-xs text-slate-500 sm:col-span-2">
          <legend>
            <T k="bot.networks" />
          </legend>
          <div className="mt-1 flex flex-wrap gap-3">
            {NETWORKS.map((n) => (
              <label key={n} className="flex items-center gap-1 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={flow.trigger.providers.includes(n)}
                  onChange={(e) =>
                    setFlow({ ...flow, trigger: { ...flow.trigger, providers: e.target.checked ? [...flow.trigger.providers, n] : flow.trigger.providers.filter((p) => p !== n) } })
                  }
                />
                {n}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block text-xs text-slate-500">
          <T k="bot.timeout" />
          <input className={input} type="number" min={5} max={1440} value={flow.timeoutMinutes} onChange={(e) => setFlow({ ...flow, timeoutMinutes: Number(e.target.value) || 60 })} />
        </label>
        <label className="block text-xs text-slate-500">
          <T k="bot.firstStep" />
          <select className={input} value={flow.startStepId} onChange={(e) => setFlow({ ...flow, startStepId: e.target.value })}>
            {flow.steps.map((s) => (
              <option key={s.id} value={s.id}>
                {s.id} · {t(`bot.type.${s.type}`)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-semibold text-ink">
          <T k="bot.steps" />
        </p>
        <p className="text-[11px] text-slate-500">{t('bot.textHint')}</p>
        <ol className="space-y-2">
          {flow.steps.map((s, i) => (
            <StepCard key={s.id} step={s} steps={flow.steps} onChange={(next) => setStep(i, next)} onRemove={() => removeStep(i)} />
          ))}
        </ol>
        <Button size="sm" variant="outline" disabled={flow.steps.length >= 40} onClick={() => setFlow((f) => ({ ...f, steps: [...f.steps, blankStep('message', nextFreeId(f.steps))] }))}>
          <T k="bot.addStep" />
        </Button>
      </div>

      <Simulator flow={withKeywords()} />

      <div className="flex justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={onClose}>
          <T k="feedback.cancel" />
        </Button>
        <Button size="sm" variant="primary" isLoading={save.isPending} disabled={!flow.name.trim()} onClick={() => save.mutate()}>
          <T k="bot.save" />
        </Button>
      </div>
    </div>
  );
}

export function ChatbotFlows({ canEdit }: { canEdit: boolean }) {
  const { t } = useI18n();
  const client = useQueryClient();
  const flows = useQuery({ queryKey: ['inbox-automation', 'flows'], queryFn: () => inboxAutomationApi.listFlows() });
  const [editing, setEditing] = React.useState<(ChatbotFlow & { _id?: string }) | null>(null);
  const remove = useMutation({
    mutationFn: (id: string) => inboxAutomationApi.deleteFlow(id),
    onSuccess: () => {
      notify.success(t('bot.deleted'));
      client.invalidateQueries({ queryKey: ['inbox-automation', 'flows'] });
    },
    onError: (err) => notify.error(errorText(err)),
  });
  const toggle = useMutation({
    mutationFn: (f: ChatbotFlow & { _id: string }) => inboxAutomationApi.updateFlow(f._id, { ...f, enabled: !f.enabled }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['inbox-automation', 'flows'] }),
    onError: (err) => notify.error(errorText(err)),
  });

  return (
    <div className="space-y-3">
      {canEdit && !editing ? (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setEditing(emptyFlow())}>
            <T k="bot.new" />
          </Button>
          <Button size="sm" variant="outline" onClick={() => setEditing(leadTemplate())}>
            <T k="bot.fromTemplate" />
          </Button>
        </div>
      ) : null}
      {editing ? <FlowEditor key={editing._id || 'new'} initial={editing} onClose={() => setEditing(null)} /> : null}
      <ul className="space-y-2">
        {(flows.data || []).map((f) => (
          <li key={f._id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-3 py-2 text-sm">
            <span>
              <span className="font-semibold">{f.name}</span>
              <span className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-semibold ${f.enabled ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40' : 'bg-slate-100 text-slate-500 dark:bg-slate-800'}`}>{f.enabled ? t('bot.on') : t('bot.off')}</span>
              <span className="ml-2 text-xs text-slate-500">{f.trigger.type === 'keyword' ? f.trigger.keywords.join(', ') : t('bot.triggerNew')}</span>
            </span>
            {canEdit ? (
              <span className="flex gap-1">
                <Button size="sm" variant="ghost" isLoading={toggle.isPending && toggle.variables?._id === f._id} onClick={() => toggle.mutate(f)}>
                  {f.enabled ? t('bot.off') : t('bot.on')}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setEditing(f)}>
                  <T k="common.edit" />
                </Button>
                <Button size="sm" variant="ghost" isLoading={remove.isPending && remove.variables === f._id} onClick={() => remove.mutate(f._id)}>
                  <T k="common.delete" />
                </Button>
              </span>
            ) : null}
          </li>
        ))}
      </ul>
      {flows.data && !flows.data.length && !editing ? (
        <p className="text-sm text-slate-500">
          <T k="bot.empty" />
        </p>
      ) : null}
    </div>
  );
}
