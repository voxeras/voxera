'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { Input, Select } from '@voxera/ui';

export interface NetworkPublishOptionsValue {
  subreddit: string;
  title: string;
  topicType: string;
  eventStart: string;
  eventTitle: string;
  offerTitle: string;
  actionType: string;
  visibility: string;
  spoiler: string;
  pollQuestion: string;
  pollOptions: string;
  telegramPollOptions: string;
}

export function NetworkPublishOptions({
  providers,
  value,
  onChange,
}: {
  providers: string[];
  value: NetworkPublishOptionsValue;
  onChange: (next: NetworkPublishOptionsValue) => void;
}) {
  const { t } = useI18n();
  const set = (patch: Partial<NetworkPublishOptionsValue>) => onChange({ ...value, ...patch });
  return (
    <div className="mt-4 space-y-4">
      {providers.includes('reddit') ? (
        <div className="space-y-3 rounded-2xl border border-orange-200 bg-orange-50/50 p-4 dark:border-orange-900/40 dark:bg-orange-950/20">
          <p className="text-sm font-semibold">{'Reddit'}</p>
          <Input label={t('ui.networkPublishOptions.subreddit')} value={value.subreddit} placeholder={t('ui.networkPublishOptions.marketing')} onChange={(event) => set({ subreddit: event.target.value })} />
          <Input label={t('ui.advocacy.title')} value={value.title} onChange={(event) => set({ title: event.target.value })} />
        </div>
      ) : null}
      {providers.includes('google_business') ? (
        <div className="space-y-3 rounded-2xl border border-blue-200 bg-blue-50/50 p-4 dark:border-blue-900/40 dark:bg-blue-950/20">
          <p className="text-sm font-semibold"><T k="ui.networkPublishOptions.googleBusinessProfile" /></p>
          <Select
            label={t('ui.networkPublishOptions.postType')}
            value={value.topicType}
            options={[
              { value: 'STANDARD', label: 'Update' },
              { value: 'EVENT', label: 'Event' },
              { value: 'OFFER', label: 'Offer' },
            ]}
            onChange={(event) => set({ topicType: event.target.value })}
          />
          {value.topicType === 'EVENT' ? (
            <>
              <Input label={t('ui.networkPublishOptions.eventTitle')} value={value.eventTitle} onChange={(event) => set({ eventTitle: event.target.value })} />
              <Input label={t('ui.networkPublishOptions.startDate')} type="date" value={value.eventStart} onChange={(event) => set({ eventStart: event.target.value })} />
            </>
          ) : null}
          {value.topicType === 'OFFER' ? (
            <Input label={t('ui.networkPublishOptions.offerTitle')} value={value.offerTitle} onChange={(event) => set({ offerTitle: event.target.value })} />
          ) : null}
          <Select
            label={t('ui.networkPublishOptions.button')}
            value={value.actionType}
            options={[
              { value: 'LEARN_MORE', label: 'Learn more' },
              { value: 'CALL', label: 'Call' },
              { value: 'ORDER', label: 'Order' },
              { value: 'BOOK', label: 'Book' },
              { value: 'SIGN_UP', label: 'Sign up' },
            ]}
            onChange={(event) => set({ actionType: event.target.value })}
          />
        </div>
      ) : null}
      {providers.includes('mastodon') ? (
        <div className="space-y-3 rounded-2xl border border-violet-200 bg-violet-50/50 p-4 dark:border-violet-900/40 dark:bg-violet-950/20">
          <p className="text-sm font-semibold">{'Mastodon'}</p>
          <Select
            label={t('ui.networkPublishOptions.visibility')}
            value={value.visibility}
            options={[
              { value: 'public', label: 'Public' },
              { value: 'unlisted', label: 'Unlisted' },
              { value: 'private', label: 'Followers' },
              { value: 'direct', label: 'Direct' },
            ]}
            onChange={(event) => set({ visibility: event.target.value })}
          />
          <Input label={t('ui.networkPublishOptions.contentWarning')} value={value.spoiler} onChange={(event) => set({ spoiler: event.target.value })} />
          <Input label={t('ui.networkPublishOptions.pollChoicesSeparatedByCommas')} value={value.pollOptions} onChange={(event) => set({ pollOptions: event.target.value })} />
        </div>
      ) : null}
      {providers.includes('telegram') ? (
        <div className="space-y-3 rounded-2xl border border-sky-200 bg-sky-50/50 p-4 dark:border-sky-900/40 dark:bg-sky-950/20">
          <p className="text-sm font-semibold">{'Telegram'}</p>
          <Input label={t('ui.networkPublishOptions.pollQuestion')} value={value.pollQuestion} onChange={(event) => set({ pollQuestion: event.target.value })} />
          <Input label={t('ui.networkPublishOptions.pollChoicesSeparatedByCommas')} value={value.telegramPollOptions} onChange={(event) => set({ telegramPollOptions: event.target.value })} />
        </div>
      ) : null}
    </div>
  );
}
