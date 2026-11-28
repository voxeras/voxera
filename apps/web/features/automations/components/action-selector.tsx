'use client';

import * as React from 'react';
import { Select, Button } from '@voxera/ui';
import type { WorkflowAction, ActionType } from '../types/automation.types';
import { useTenantStore } from '../../../lib/tenant/tenant-store';
import { useWorkspaceMembers } from '../../../lib/query/hooks/use-workspaces';

export interface ActionSelectorProps {
  actions: WorkflowAction[];
  onChange: (actions: WorkflowAction[]) => void;
}

const ACTION_OPTIONS: Array<{ value: ActionType; label: string }> = [
  { value: 'send_notification', label: 'Send a notification' },
  { value: 'assign_conversation', label: 'Assign to a person' },
  { value: 'assign_round_robin', label: 'Assign round-robin' },
  { value: 'change_priority', label: 'Change priority' },
  { value: 'add_tag', label: 'Add a tag' },
  { value: 'send_reply', label: 'Send an automatic reply' },
  { value: 'ai_answer', label: 'Answer from the knowledge base (AI)' },
  { value: 'call_webhook', label: 'Call a webhook' },
];

type Member = { userId: string; email?: string; firstName?: string; lastName?: string };

const inputCls = 'rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900';
const nameOf = (m: Member) => [m.firstName, m.lastName].filter(Boolean).join(' ') || m.email || m.userId;

/** The settings each action needs. Without these, rules saved fine but failed when they ran. */
function ActionConfig({ action, members, onChange }: { action: WorkflowAction; members: Member[]; onChange: (config: Record<string, unknown>) => void }) {
  const c = action.config || {};
  const set = (patch: Record<string, unknown>) => onChange({ ...c, ...patch });
  switch (action.type) {
    case 'send_notification':
      return (
        <div className="flex w-full flex-wrap gap-2">
          <input className={`${inputCls} w-48`} placeholder="Title" value={String(c.title || '')} onChange={(e) => set({ title: e.target.value })} />
          <input className={`${inputCls} flex-1`} placeholder="Message (leave empty to use the message text)" value={String(c.message || '')} onChange={(e) => set({ message: e.target.value })} />
        </div>
      );
    case 'assign_conversation':
      return (
        <select aria-label="Assign to" className={inputCls} value={String(c.userId || '')} onChange={(e) => set({ userId: e.target.value })}>
          <option value="">Choose a person</option>
          {members.map((m) => (
            <option key={m.userId} value={m.userId}>
              {nameOf(m)}
            </option>
          ))}
        </select>
      );
    case 'assign_round_robin': {
      const chosen = Array.isArray(c.userIds) ? (c.userIds as string[]) : [];
      return (
        <div className="w-full space-y-1 text-sm">
          <p className="text-xs text-slate-500">Each new conversation goes to whoever has the fewest open ones.</p>
          <div className="flex flex-wrap gap-3">
            {members.map((m) => (
              <label key={m.userId} className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={chosen.includes(m.userId)}
                  onChange={(e) => set({ userIds: e.target.checked ? [...chosen, m.userId] : chosen.filter((id) => id !== m.userId) })}
                />
                {nameOf(m)}
              </label>
            ))}
          </div>
        </div>
      );
    }
    case 'change_priority':
      return (
        <select aria-label="Priority" className={inputCls} value={String(c.priority || '')} onChange={(e) => set({ priority: e.target.value })}>
          <option value="">Choose priority</option>
          {['low', 'normal', 'high', 'urgent'].map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      );
    case 'add_tag':
      return <input className={inputCls} placeholder="Tag" value={String(c.tag || '')} onChange={(e) => set({ tag: e.target.value })} />;
    case 'call_webhook':
      return <input className={`${inputCls} w-full`} type="url" placeholder="https://…" value={String(c.url || '')} onChange={(e) => set({ url: e.target.value })} />;
    case 'send_reply':
      return (
        <div className="w-full space-y-1.5">
          <textarea className={`${inputCls} w-full`} rows={2} maxLength={1000} placeholder="Reply text" value={String(c.text || '')} onChange={(e) => set({ text: e.target.value })} />
          <label className="flex items-center gap-1.5 text-xs text-slate-600">
            <input type="checkbox" checked={c.allowComments === true} onChange={(e) => set({ allowComments: e.target.checked })} />
            Also reply to public comments (off: direct messages only)
          </label>
          <p className="text-xs text-slate-500">Sent at most once a day per conversation, with your automated-reply footer.</p>
        </div>
      );
    case 'ai_answer':
      return (
        <div className="w-full space-y-1.5 text-sm">
          <label className="flex items-center gap-1.5">
            <input type="radio" checked={c.mode !== 'send'} onChange={() => set({ mode: 'draft' })} />
            Draft a reply as an internal note for a person to send (recommended)
          </label>
          <label className="flex items-center gap-1.5">
            <input type="radio" checked={c.mode === 'send'} onChange={() => set({ mode: 'send' })} />
            Send automatically when the knowledge base clearly answers
          </label>
          <p className="text-xs text-slate-500">If the knowledge base doesn’t cover it, the conversation is tagged “needs-human” and the team is notified.</p>
        </div>
      );
    default:
      return null;
  }
}

export function ActionSelector({ actions, onChange }: ActionSelectorProps) {
  const workspaceId = useTenantStore((s) => s.activeWorkspace?._id || '');
  const { data: members = [] } = useWorkspaceMembers(workspaceId);

  const handleAdd = () => {
    onChange([...actions, { id: `act-${Date.now()}`, type: 'send_notification', config: {} }]);
  };
  const handleUpdate = (id: string, partial: Partial<WorkflowAction>) => {
    onChange(actions.map((a) => (a.id === id ? { ...a, ...partial } : a)));
  };
  const handleRemove = (id: string) => onChange(actions.filter((a) => a.id !== id));

  return (
    <div className="space-y-3">
      {actions.map((act, idx) => (
        <div key={act.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-950/40">
          <span className="text-[10px] font-bold uppercase text-slate-400">THEN ({idx + 1})</span>
          <Select
            value={act.type}
            onChange={(e: any) => handleUpdate(act.id, { type: e.target.value as ActionType, config: {} })}
            options={ACTION_OPTIONS}
            className="w-64"
          />
          <Button variant="ghost" size="sm" onClick={() => handleRemove(act.id)} className="text-xs text-rose-500 hover:text-rose-700" aria-label="Remove action">
            ✕
          </Button>
          <ActionConfig action={act} members={members as unknown as Member[]} onChange={(config) => handleUpdate(act.id, { config })} />
        </div>
      ))}
      <Button variant="outline" size="sm" onClick={handleAdd} className="text-xs">
        + Add action
      </Button>
    </div>
  );
}
