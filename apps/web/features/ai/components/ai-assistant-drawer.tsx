'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { Drawer, Button, Textarea, Spinner } from '@voxera/ui';
import { apiClient } from '../../../lib/api/client';
import { contentApi } from '../../../lib/api/content';
import { planUpgradeMessage } from '../../../lib/billing/plan-error';

export interface AiAssistantDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onInsert?: (text: string) => void;
}

export function AiAssistantDrawer({ isOpen, onClose, onInsert }: AiAssistantDrawerProps) {
  const { t } = useI18n();
  const [prompt, setPrompt] = React.useState('');
  const [messages, setMessages] = React.useState<
    { role: 'user' | 'assistant'; text: string }[]
  >([
    {
      role: 'assistant',
      text: 'Ask for a draft. I will use the captions already published on your connected accounts.',
    },
  ]);
  const [isLoading, setIsLoading] = React.useState(false);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isLoading) return;

    const userPrompt = prompt.trim();
    setPrompt('');
    setMessages((prev) => [...prev, { role: 'user', text: userPrompt }]);
    setIsLoading(true);

    try {
      const items = await contentApi.list().catch(() => []);
      const samples = items
        .slice(0, 8)
        .map((item) => {
          const meta = item.metadata as { text?: string } | undefined;
          return meta?.text || item.notes || item.title;
        })
        .filter(Boolean)
        .join('\n');
      const fullPrompt = `${userPrompt}\n\nRecent published captions from this account:\n${samples || 'None yet.'}`.slice(0, 4000);
      const data = await apiClient.post<{ content: string }>('/api/v1/ai/generate', { prompt: fullPrompt });
      const reply = data.content || 'No draft came back.';
      setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: planUpgradeMessage(err, 'The draft could not be generated.') },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const latest = [...messages].reverse().find((message) => message.role === 'assistant');

  return (
    <Drawer isOpen={isOpen} onClose={onClose} position="right" title={t('ui.aiAssistantDrawer.voxeraAiStrategist')}>
      <div className="flex flex-col h-[calc(100vh-140px)] justify-between space-y-4">
        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`rounded-2xl p-4 text-xs leading-relaxed ${
                m.role === 'assistant'
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200'
                  : 'bg-primary-600 text-white ml-6'
              }`}
            >
              <div className="text-[10px] font-bold uppercase tracking-wider mb-1 opacity-70">
                {m.role === 'assistant' ? 'Voxera AI' : 'You'}
              </div>
              <p className="whitespace-pre-wrap">{m.text}</p>
            </div>
          ))}

          {isLoading && (
            <div className="flex items-center gap-2 p-3 text-xs text-slate-400">
              <Spinner size="sm" color="primary" />
              <span><T k="ui.aiAssistantDrawer.writingFromYourRecentPosts" /></span>
            </div>
          )}
        </div>

        <form onSubmit={handleSend} className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <Textarea
            placeholder={t('ui.aiAssistantDrawer.askForACaptionA')}
            rows={2}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            {onInsert && latest && latest.text.length > 40 ? (
              <Button
                variant="outline"
                size="sm"
                type="button"
                onClick={() => {
                  onInsert(latest.text);
                  onClose();
                }}
              >
                <T k="ui.aiAssistantDrawer.insertIntoCompose" />
              </Button>
            ) : null}
            <Button variant="default" size="sm" type="submit" disabled={!prompt.trim() || isLoading}>
              <T k="ui.aiAssistantDrawer.askAssistant" />
            </Button>
          </div>
        </form>
      </div>
    </Drawer>
  );
}
