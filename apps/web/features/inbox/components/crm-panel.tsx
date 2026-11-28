'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@voxera/ui';
import { crmApi } from '../../../lib/api/crm';
import { notify } from '../../../lib/feedback/notify';
import { useHasFeature } from '../../../lib/query/hooks/use-entitlements';

const ZENDESK_STATUS: Record<string, string> = {
  new: 'New',
  open: 'Open',
  pending: 'Pending',
  hold: 'On hold',
  solved: 'Solved',
  closed: 'Closed',
  unknown: 'Status unavailable',
};

const errorText = (err: unknown) => (err instanceof Error && err.message ? err.message : 'Something went wrong. Please try again.');

/** Send a conversation to Zendesk or Salesforce, and see what it's already linked to. Hidden when neither is connected. */
export function CrmPanel({ conversationId }: { conversationId: string }) {
  const { allowed } = useHasFeature('integrations');
  const client = useQueryClient();
  const status = useQuery({ queryKey: ['crm', conversationId], queryFn: () => crmApi.status(conversationId), enabled: !!allowed, staleTime: 30_000 });
  const refresh = () => client.invalidateQueries({ queryKey: ['crm', conversationId] });
  const [company, setCompany] = React.useState('');
  const [note, setNote] = React.useState('');

  const ticket = useMutation({
    mutationFn: () => crmApi.createZendeskTicket(conversationId),
    onSuccess: () => {
      notify.success('Zendesk ticket created with the conversation transcript.');
      refresh();
    },
    onError: (err) => notify.error(errorText(err)),
  });
  const lead = useMutation({
    mutationFn: () => crmApi.createSalesforceLead(conversationId, company.trim() ? { company: company.trim() } : {}),
    onSuccess: () => {
      notify.success('Salesforce lead created.');
      refresh();
    },
    onError: (err) => notify.error(errorText(err)),
  });
  const activity = useMutation({
    mutationFn: () => crmApi.logSalesforceActivity(conversationId, note),
    onSuccess: () => {
      notify.success('Logged to Salesforce.');
      setNote('');
      refresh();
    },
    onError: (err) => notify.error(errorText(err)),
  });

  const s = status.data;
  if (!allowed || !s || (!s.zendesk.connected && !s.salesforce.connected)) return null;

  return (
    <div className="space-y-3">
      <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Send to CRM</span>

      {s.zendesk.connected && (
        <div className="space-y-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
          <p className="font-semibold">Zendesk</p>
          {s.zendesk.ticket ? (
            <p>
              <a href={s.zendesk.ticket.url} target="_blank" rel="noreferrer" className="font-semibold text-indigo-600 underline">
                Ticket #{s.zendesk.ticket.ticketId}
              </a>{' '}
              · {ZENDESK_STATUS[s.zendesk.ticket.status] || s.zendesk.ticket.status}
            </p>
          ) : (
            <Button size="sm" variant="outline" isLoading={ticket.isPending} onClick={() => ticket.mutate()}>
              Create ticket
            </Button>
          )}
        </div>
      )}

      {s.salesforce.connected && (
        <div className="space-y-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
          <p className="font-semibold">Salesforce</p>
          {s.salesforce.lead ? (
            <>
              <p>
                <a href={s.salesforce.lead.url} target="_blank" rel="noreferrer" className="font-semibold text-indigo-600 underline">
                  Open lead
                </a>
                {s.salesforce.lead.lastActivityAt ? <span className="text-slate-500"> · last logged {new Date(s.salesforce.lead.lastActivityAt).toLocaleDateString()}</span> : null}
              </p>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional note"
                aria-label="Activity note"
                className="w-full rounded-lg border border-slate-200 bg-transparent p-2 dark:border-slate-700"
              />
              <Button size="sm" variant="outline" isLoading={activity.isPending} onClick={() => activity.mutate()}>
                Log conversation as activity
              </Button>
            </>
          ) : (
            <>
              <input
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Company (optional)"
                aria-label="Company"
                className="w-full rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 dark:border-slate-700"
              />
              <Button size="sm" variant="outline" isLoading={lead.isPending} onClick={() => lead.mutate()}>
                Create lead
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
