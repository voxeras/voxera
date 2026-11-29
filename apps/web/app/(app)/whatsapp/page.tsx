'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { StudioShell, useStudio } from '../../../components/studio/studio-shell';
import { studioApi } from '../../../lib/api/studios';
import { Button, Input, Select } from '@voxera/ui';
import { useI18n } from '../../../lib/i18n/provider';

function WhatsAppDesk() {
  const { t } = useI18n();
  const { accountId } = useStudio();
  const [items, setItems] = React.useState<any[]>([]);
  const [templates, setTemplates] = React.useState<any[]>([]);
  const [to, setTo] = React.useState('');
  const [template, setTemplate] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    studioApi.list('whatsapp', accountId, 'conversations').then((data) => setItems(data.items || [])).catch((err: Error) => setError(err.message));
    studioApi.list('whatsapp', accountId, 'templates').then((rows) => {
      const list = Array.isArray(rows) ? rows : [];
      setTemplates(list);
      if (list[0]) setTemplate(`${list[0].name}|${list[0].language}`);
    }).catch((err: Error) => setError(err.message));
  }, [accountId]);

  const send = () => {
    const [name, language] = template.split('|');
    studioApi.post('whatsapp', accountId, 'templates/send', { to, name, language }).catch((err: Error) => setError(err.message));
  };

  return (
    <div className="space-y-6">
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <section className="space-y-2">
        <h2 className="text-sm font-semibold"><T k="ui.whatsapp.conversations" /></h2>
        {items.length === 0 ? <p className="text-sm text-slate-500"><T k="ui.whatsapp.messagesAppearHereAfterWhatsapp" /></p> : null}
        {items.map((item) => (
          <article key={item.id} className="rounded-2xl border border-slate-200 p-4 text-sm dark:border-slate-800">
            <p className="font-medium">{item.type}</p>
            <p className="mt-1">{item.text}</p>
          </article>
        ))}
      </section>
      <section className="space-y-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
        <h2 className="text-sm font-semibold"><T k="ui.whatsapp.approvedTemplate" /></h2>
        <p className="text-xs text-slate-500"><T k="ui.whatsapp.outsideThe24HourWindow" /></p>
        <Input label={t('ui.whatsapp.phoneNumber')} value={to} onChange={(event) => setTo(event.target.value)} />
        <Select
          label={t('compose.template')}
          value={template}
          options={templates.map((row) => ({ value: `${row.name}|${row.language}`, label: `${row.name} (${row.status})` }))}
          onChange={(event) => setTemplate(event.target.value)}
        />
        <Button onClick={send} disabled={!to || !template}><T k="ui.whatsapp.sendTemplate" /></Button>
      </section>
    </div>
  );
}

export default function WhatsAppStudioPage() {
  const { t } = useI18n();
  return (
    <StudioShell provider="whatsapp" providers={['whatsapp']} title={t('studios.whatsappTitle')} description={t('studios.whatsappDescription')} storageKey="voxera.whatsapp.account">
      <WhatsAppDesk />
    </StudioShell>
  );
}
