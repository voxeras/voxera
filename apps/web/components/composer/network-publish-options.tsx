'use client';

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
  const set = (patch: Partial<NetworkPublishOptionsValue>) => onChange({ ...value, ...patch });
  return (
    <div className="mt-4 space-y-4">
      {providers.includes('reddit') ? (
        <div className="space-y-3 rounded-2xl border border-orange-200 bg-orange-50/50 p-4 dark:border-orange-900/40 dark:bg-orange-950/20">
          <p className="text-sm font-semibold">Reddit</p>
          <Input label="Subreddit" value={value.subreddit} placeholder="marketing" onChange={(event) => set({ subreddit: event.target.value })} />
          <Input label="Title" value={value.title} onChange={(event) => set({ title: event.target.value })} />
        </div>
      ) : null}
      {providers.includes('google_business') ? (
        <div className="space-y-3 rounded-2xl border border-blue-200 bg-blue-50/50 p-4 dark:border-blue-900/40 dark:bg-blue-950/20">
          <p className="text-sm font-semibold">Google Business Profile</p>
          <Select
            label="Post type"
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
              <Input label="Event title" value={value.eventTitle} onChange={(event) => set({ eventTitle: event.target.value })} />
              <Input label="Start date" type="date" value={value.eventStart} onChange={(event) => set({ eventStart: event.target.value })} />
            </>
          ) : null}
          {value.topicType === 'OFFER' ? (
            <Input label="Offer title" value={value.offerTitle} onChange={(event) => set({ offerTitle: event.target.value })} />
          ) : null}
          <Select
            label="Button"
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
          <p className="text-sm font-semibold">Mastodon</p>
          <Select
            label="Visibility"
            value={value.visibility}
            options={[
              { value: 'public', label: 'Public' },
              { value: 'unlisted', label: 'Unlisted' },
              { value: 'private', label: 'Followers' },
              { value: 'direct', label: 'Direct' },
            ]}
            onChange={(event) => set({ visibility: event.target.value })}
          />
          <Input label="Content warning" value={value.spoiler} onChange={(event) => set({ spoiler: event.target.value })} />
          <Input label="Poll choices, separated by commas" value={value.pollOptions} onChange={(event) => set({ pollOptions: event.target.value })} />
        </div>
      ) : null}
      {providers.includes('telegram') ? (
        <div className="space-y-3 rounded-2xl border border-sky-200 bg-sky-50/50 p-4 dark:border-sky-900/40 dark:bg-sky-950/20">
          <p className="text-sm font-semibold">Telegram</p>
          <Input label="Poll question" value={value.pollQuestion} onChange={(event) => set({ pollQuestion: event.target.value })} />
          <Input label="Poll choices, separated by commas" value={value.telegramPollOptions} onChange={(event) => set({ telegramPollOptions: event.target.value })} />
        </div>
      ) : null}
    </div>
  );
}
