'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@voxera/ui';
import { crmApi } from '../../../lib/api/crm';
import { notify } from '../../../lib/feedback/notify';
import { useHasFeature } from '../../../lib/query/hooks/use-entitlements';
import { T } from '../../../components/i18n/t';
import { useI18n } from '../../../lib/i18n/provider';
import { fmt } from '../../../lib/i18n/format';

const ZENDESK_STATUS: Record<string, string> = {
  new: 'New',
  open: 'Open',
  pending: 'Pending',
  hold: 'On hold',
  solved: 'Solved',
  closed: 'Closed',
  unknown: 'Status unavailable',
};

const FRESHDESK_STATUS: Record<string, string> = { open: 'Open', pending: 'Pending', resolved: 'Resolved', closed: 'Closed', unknown: 'Status unavailable' };

const errorText = (err: unknown) => (err instanceof Error && err.message ? err.message : 'Something went wrong. Please try again.');

/** Send a conversation to a helpdesk or CRM, and see what it's already linked to. Hidden when none is connected. */
export function CrmPanel({ conversationId }: { conversationId: string }) {
  const { t } = useI18n();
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
  const [hubNote, setHubNote] = React.useState('');
  const [dealName, setDealName] = React.useState('');
  const freshdeskTicket = useMutation({
    mutationFn: () => crmApi.createFreshdeskTicket(conversationId),
    onSuccess: () => {
      notify.success('Freshdesk ticket created with the conversation transcript.');
      refresh();
    },
    onError: (err) => notify.error(errorText(err)),
  });
  const deal = useMutation({
    mutationFn: () => crmApi.createHubSpotDeal(conversationId, dealName.trim() ? { name: dealName.trim() } : {}),
    onSuccess: () => {
      notify.success('HubSpot deal created and the conversation added to its timeline.');
      setDealName('');
      refresh();
    },
    onError: (err) => notify.error(errorText(err)),
  });
  const hubspotNote = useMutation({
    mutationFn: () => crmApi.logHubSpotNote(conversationId, hubNote),
    onSuccess: () => {
      notify.success('Logged to the HubSpot timeline.');
      setHubNote('');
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
  if (!allowed || !s || (!s.zendesk.connected && !s.salesforce.connected && !s.freshdesk?.connected && !s.hubspot?.connected)) return null;

  return (
    <div className="space-y-3">
      <span className="text-xs font-bold uppercase tracking-wider text-slate-400"><T k="crm.title" /></span>

      {s.zendesk.connected && (
        <div className="space-y-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
          <p className="font-semibold">{'Zendesk'}</p>
          {s.zendesk.ticket ? (
            <p>
              <a href={s.zendesk.ticket.url} target="_blank" rel="noreferrer" className="font-semibold text-indigo-600 underline">
                <T k="ui.componentsCrmPanel.ticket" />{s.zendesk.ticket.ticketId}
              </a>{' '}
              · {ZENDESK_STATUS[s.zendesk.ticket.status] || s.zendesk.ticket.status}
              {s.zendesk.twoWaySync ? <span className="text-slate-500"> · {t('crm.synced')}</span> : null}
            </p>
          ) : (
            <Button size="sm" variant="outline" isLoading={ticket.isPending} onClick={() => ticket.mutate()}>
              <T k="crm.createTicket" />
            </Button>
          )}
        </div>
      )}

      {s.freshdesk?.connected && (
        <div className="space-y-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
          <p className="font-semibold">{'Freshdesk'}</p>
          {s.freshdesk.ticket ? (
            <p>
              <a href={s.freshdesk.ticket.url} target="_blank" rel="noreferrer" className="font-semibold text-indigo-600 underline">
                <T k="ui.componentsCrmPanel.ticket" />{s.freshdesk.ticket.ticketId}
              </a>{' '}
              · {FRESHDESK_STATUS[s.freshdesk.ticket.status] || s.freshdesk.ticket.status}
            </p>
          ) : (
            <Button size="sm" variant="outline" isLoading={freshdeskTicket.isPending} onClick={() => freshdeskTicket.mutate()}>
              <T k="crm.createTicket" />
            </Button>
          )}
        </div>
      )}

      {s.salesforce.connected && (
        <div className="space-y-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
          <p className="font-semibold">{'Salesforce'}</p>
          {s.salesforce.lead ? (
            <>
              <p>
                <a href={s.salesforce.lead.url} target="_blank" rel="noreferrer" className="font-semibold text-indigo-600 underline">
                  <T k="crm.openLead" />
                </a>
                {s.salesforce.lead.lastActivityAt ? <span className="text-slate-500"> · {t('crm.lastLogged', { date: fmt.date(s.salesforce.lead.lastActivityAt) })}</span> : null}
              </p>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t('crm.optionalNote')}
                aria-label={t('crm.activityNote')}
                className="w-full rounded-lg border border-slate-200 bg-transparent p-2 dark:border-slate-700"
              />
              <Button size="sm" variant="outline" isLoading={activity.isPending} onClick={() => activity.mutate()}>
                <T k="crm.logActivity" />
              </Button>
            </>
          ) : (
            <>
              <input
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder={t('crm.companyOptional')}
                aria-label={t('crm.company')}
                className="w-full rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 dark:border-slate-700"
              />
              <Button size="sm" variant="outline" isLoading={lead.isPending} onClick={() => lead.mutate()}>
                <T k="crm.createLead" />
              </Button>
            </>
          )}
        </div>
      )}

      {s.hubspot?.connected && (
        <div className="space-y-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
          <p className="font-semibold">{'HubSpot'}</p>
          {s.hubspot.deal ? (
            <>
              <p>
                {s.hubspot.deal.url ? (
                  <a href={s.hubspot.deal.url} target="_blank" rel="noreferrer" className="font-semibold text-indigo-600 underline">
                    <T k="crm.openDeal" />
                  </a>
                ) : (
                  <span className="font-semibold"><T k="crm.dealCreated" /></span>
                )}
                {s.hubspot.deal.lastNoteAt ? <span className="text-slate-500"> · {t('crm.lastLogged', { date: fmt.date(s.hubspot.deal.lastNoteAt) })}</span> : null}
              </p>
              <textarea
                rows={2}
                value={hubNote}
                onChange={(e) => setHubNote(e.target.value)}
                placeholder={t('crm.optionalNote')}
                aria-label={t('crm.hubspotNote')}
                className="w-full rounded-lg border border-slate-200 bg-transparent p-2 dark:border-slate-700"
              />
              <Button size="sm" variant="outline" isLoading={hubspotNote.isPending} onClick={() => hubspotNote.mutate()}>
                <T k="crm.logTimeline" />
              </Button>
            </>
          ) : (
            <>
              <input
                value={dealName}
                onChange={(e) => setDealName(e.target.value)}
                placeholder={t('crm.dealNameOptional')}
                aria-label={t('crm.dealName')}
                className="w-full rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 dark:border-slate-700"
              />
              <Button size="sm" variant="outline" isLoading={deal.isPending} onClick={() => deal.mutate()}>
                <T k="crm.createDeal" />
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
