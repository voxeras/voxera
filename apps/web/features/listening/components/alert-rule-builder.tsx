'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Input, Select, Button } from '@voxera/ui';
import { useCreateListeningAlert, useListeningStreams } from '../hooks/use-listening';
import { EMPTY_LIST } from '@/lib/query/empty';
import { notify } from '@/lib/feedback/notify';

export function AlertRuleBuilder() {
  const router = useRouter();
  const { data: streams = EMPTY_LIST } = useListeningStreams();
  const createAlertMutation = useCreateListeningAlert();

  const [streamId, setStreamId] = React.useState(streams[0]?.id || 'str-1');
  const [name, setName] = React.useState('');
  const [thresholdType, setThresholdType] = React.useState<
    'volume_spike' | 'negative_sentiment_spike' | 'influencer_mention' | 'relative_spike'
  >('negative_sentiment_spike');
  const [thresholdValue, setThresholdValue] = React.useState(25);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const stream = streams.find((s) => s.id === streamId);

    try {
      await createAlertMutation.mutateAsync({
        streamId,
        streamName: stream?.name || 'Social Stream',
        name: name.trim(),
        thresholdType,
        thresholdValue: Number(thresholdValue),
        channels: ['in_app', 'email'],
        enabled: true,
      });
      router.push('/listening/alerts');
    } catch (err: any) {
      notify.error(err.message || 'Failed to create listening alert');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4 max-w-2xl">
      <Input
        label="Alert Rule Name"
        placeholder="e.g. Critical Brand Sentiment Alert"
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
      />

      <Select
        label="Associated Listening Stream"
        value={streamId}
        onChange={(e: any) => setStreamId(e.target.value)}
        options={streams.map((s) => ({ value: s.id, label: s.name }))}
      />

      <Select
        label="Threshold Trigger Condition"
        value={thresholdType}
        onChange={(e: any) => setThresholdType(e.target.value as any)}
        options={[
          { value: 'negative_sentiment_spike', label: 'Negative Sentiment Percentage Spike' },
          { value: 'relative_spike', label: 'Unusual volume (× the usual for this time)' },
          { value: 'volume_spike', label: 'Sudden Mention Volume Spike' },
          { value: 'influencer_mention', label: 'High-Follower Influencer Mention' },
        ]}
      />

      <Input
        label="Threshold Numerical Value"
        type="number"
        value={thresholdValue}
        onChange={(e) => setThresholdValue(Number(e.target.value))}
        hint={
          thresholdType === 'negative_sentiment_spike'
            ? 'Trigger when negative sentiment exceeds this % of total mentions'
            : thresholdType === 'influencer_mention'
            ? 'Trigger when author follower count exceeds this number'
            : 'Trigger when hourly mentions exceed this threshold'
        }
        required
      />

      <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
        <Button variant="outline" size="sm" type="button" onClick={() => router.push('/listening/alerts')}>
          Cancel
        </Button>
        <Button
          variant="default"
          size="sm"
          type="submit"
          isLoading={createAlertMutation.isPending}
          className="font-bold"
        >
          Create Listening Alert
        </Button>
      </div>
    </form>
  );
}
