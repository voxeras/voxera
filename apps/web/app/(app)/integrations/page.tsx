'use client';

import { T } from '../../../components/i18n/t';

import * as React from 'react';
import { useIntegrations, useSaveIntegration, useToggleIntegration } from '../../../lib/query/hooks/use-integrations';
import { integrationsApi } from '../../../lib/api/integrations';
import { notify } from '../../../lib/feedback/notify';
import { planUpgradeMessage } from '../../../lib/billing/plan-error';
import { Badge, Button, Input, Switch, Spinner, EmptyState } from '@voxera/ui';
import { EMPTY_LIST } from '@/lib/query/empty';

const EVENT_OPTIONS = [
  'publication.live',
  'publication.failed',
  'listening.spike',
  'inbox.comment',
  'approval.requested',
] as const;

/** These act on inbox conversations instead of receiving events. */
const CONVERSATION_INTEGRATIONS = new Set(['int-zendesk', 'int-salesforce']);

export default function IntegrationsPage() {
  const { data: integrations = EMPTY_LIST, isLoading, isError, error } = useIntegrations();
  const toggleMutation = useToggleIntegration();
  const saveMutation = useSaveIntegration();
  const [drafts, setDrafts] = React.useState<Record<string, string>>({});
  const [secrets, setSecrets] = React.useState<Record<string, string>>({});
  const [eventDrafts, setEventDrafts] = React.useState<Record<string, string[]>>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [zendeskFields, setZendeskFields] = React.useState({ subdomain: '', email: '' });
  const [connecting, setConnecting] = React.useState(false);

  // Coming back from the Salesforce sign-in page.
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('connected') === 'salesforce') notify.success('Salesforce is connected. Create leads from any inbox conversation.');
    if (params.get('error')) setFormError(params.get('error'));
    if (params.has('connected') || params.has('error')) window.history.replaceState(null, '', window.location.pathname);
  }, []);

  React.useEffect(() => {
    const next: Record<string, string[]> = {};
    for (const item of integrations) {
      next[item.id] = item.events?.length ? [...item.events] : [...EVENT_OPTIONS];
    }
    setEventDrafts(next);
  }, [integrations]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
          <T k="pages.integrations" />
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
          Destinations receive only the events you allow-list. Canva import lives on Media. Shopify lists products for shopping tags. Dropbox imports a file into the library.
        </p>
      </div>

      {formError ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
          {formError}
        </p>
      ) : null}

      {isLoading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Spinner size="lg" color="primary" />
        </div>
      ) : isError ? (
        <EmptyState title="Integrations are unavailable" description={planUpgradeMessage(error, 'The integration list could not be loaded.')} />
      ) : integrations.length === 0 ? (
        <EmptyState
          title="No Integrations Available"
          description="Third-party ecosystem connectors are currently unavailable."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {integrations.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <Badge variant="outline" size="sm" className="capitalize text-[10px]">
                    {item.category}
                  </Badge>
                  <Switch
                    checked={item.connected}
                    disabled={!item.hasDestination || toggleMutation.isPending}
                    onChange={(checked) => {
                      setFormError(null);
                      toggleMutation.mutate(
                        { id: item.id, enabled: checked },
                        { onError: (err) => setFormError(planUpgradeMessage(err, 'The connection could not be updated.')) }
                      );
                    }}
                  />
                </div>

                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{item.name}</h3>
                  <p className="mt-1 line-clamp-4 text-xs text-slate-500 dark:text-slate-400">{item.description}</p>
                </div>

                {item.destinationKind === 'oauth' ? (
                  <Button
                    size="sm"
                    isLoading={connecting}
                    onClick={async () => {
                      setFormError(null);
                      setConnecting(true);
                      try {
                        window.location.href = (await integrationsApi.salesforceConnectUrl()).url;
                      } catch (err) {
                        setConnecting(false);
                        setFormError(planUpgradeMessage(err, 'Salesforce sign-in could not start.'));
                      }
                    }}
                  >
                    {item.hasDestination ? 'Reconnect Salesforce' : 'Sign in with Salesforce'}
                  </Button>
                ) : null}
                {item.id === 'int-zendesk' ? (
                  <>
                    <Input label="Zendesk subdomain" placeholder="acme (for acme.zendesk.com)" value={zendeskFields.subdomain} onChange={(e) => setZendeskFields((f) => ({ ...f, subdomain: e.target.value }))} />
                    <Input label="Agent email" type="email" placeholder="agent@company.com" value={zendeskFields.email} onChange={(e) => setZendeskFields((f) => ({ ...f, email: e.target.value }))} />
                  </>
                ) : null}
                {item.destinationKind !== 'oauth' ? (
                <Input
                  label={item.id === 'int-zendesk' ? 'API token' : item.destinationKind === 'token' ? 'Private app token' : 'Webhook URL'}
                  type={item.destinationKind === 'token' ? 'password' : 'url'}
                  placeholder={item.hasDestination ? 'Saved. Paste a new value to replace it.' : item.destinationKind === 'token' ? 'Paste the token' : 'https://'}
                  value={drafts[item.id] || ''}
                  onChange={(event) => setDrafts((current) => ({ ...current, [item.id]: event.target.value }))}
                />
                ) : null}
                {item.id === 'int-slack' ? (
                  <Input
                    label="Signing secret"
                    type="password"
                    placeholder="Required for /voxera and approval buttons"
                    value={secrets[item.id] || ''}
                    onChange={(event) => setSecrets((current) => ({ ...current, [item.id]: event.target.value }))}
                  />
                ) : null}
                {item.hasDestination && !CONVERSATION_INTEGRATIONS.has(item.id) ? (
                  <div className="space-y-2 rounded-xl border border-slate-100 p-3 dark:border-slate-800">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Event allow-list
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {EVENT_OPTIONS.map((eventName) => {
                        const selected = (eventDrafts[item.id] || []).includes(eventName);
                        return (
                          <button
                            key={eventName}
                            type="button"
                            className={`rounded-full border px-2.5 py-1 text-[11px] ${
                              selected
                                ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900'
                                : 'border-slate-200 text-slate-500 dark:border-slate-700'
                            }`}
                            onClick={() => {
                              setEventDrafts((current) => {
                                const existing = current[item.id] || [];
                                return {
                                  ...current,
                                  [item.id]: selected
                                    ? existing.filter((value) => value !== eventName)
                                    : [...existing, eventName],
                                };
                              });
                            }}
                          >
                            {eventName}
                          </button>
                        );
                      })}
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setFormError(null);
                        integrationsApi
                          .setEvents(item.id, eventDrafts[item.id] || [])
                          .catch((err) =>
                            setFormError(planUpgradeMessage(err, 'Those events were not saved.'))
                          );
                      }}
                    >
                      Save events
                    </Button>
                  </div>
                ) : null}
                {item.hasDestination ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setFormError(null);
                      integrationsApi
                        .test(item.id)
                        .then(() => undefined)
                        .then(() => CONVERSATION_INTEGRATIONS.has(item.id) && notify.success(`${item.name} connection works.`))
                        .catch((err) => setFormError(planUpgradeMessage(err, 'Test send failed.')));
                    }}
                  >
                    {CONVERSATION_INTEGRATIONS.has(item.id) ? 'Check connection' : 'Test send'}
                  </Button>
                ) : null}
                {item.destinationKind !== 'oauth' ? (
                <Button
                  size="sm"
                  variant="outline"
                  isLoading={saveMutation.isPending}
                  onClick={() => {
                    setFormError(null);
                    saveMutation.mutate(
                      {
                        id: item.id,
                        destination: drafts[item.id] || '',
                        signingSecret: secrets[item.id],
                        fields: item.id === 'int-zendesk' ? zendeskFields : undefined,
                      },
                      {
                        onSuccess: () => {
                          setDrafts((current) => ({ ...current, [item.id]: '' }));
                          setSecrets((current) => ({ ...current, [item.id]: '' }));
                        },
                        onError: (err) => setFormError(planUpgradeMessage(err, 'The destination could not be saved.')),
                      }
                    );
                  }}
                >
                  {item.id === 'int-zendesk' ? 'Connect Zendesk' : 'Save destination'}
                </Button>
                ) : null}
                {!item.hasDestination ? (
                  <p className="text-[11px] text-slate-500">Paste a destination before this can be turned on.</p>
                ) : null}
                {item.lastDeliveryError ? (
                  <p className="text-[11px] text-rose-600">Last delivery: {item.lastDeliveryError}</p>
                ) : item.lastDeliveryAt ? (
                  <p className="text-[11px] text-slate-500">Last delivery {new Date(item.lastDeliveryAt).toLocaleString()}</p>
                ) : null}
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-400 dark:border-slate-800">
                <span>Status</span>
                <span className={item.connected ? 'font-bold text-emerald-600' : 'text-slate-400'}>
                  {item.connected ? '● Connected' : '○ Disabled'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
