'use client';

import * as React from 'react';
import { Drawer, Button, Textarea, Spinner } from '@voxera/ui';

export interface AiAssistantDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AiAssistantDrawer({ isOpen, onClose }: AiAssistantDrawerProps) {
  const [prompt, setPrompt] = React.useState('');
  const [messages, setMessages] = React.useState<
    { role: 'user' | 'assistant'; text: string }[]
  >([
    {
      role: 'assistant',
      text: 'Hello! I am your Voxera AI Social Strategist. Ask me for content calendars, viral hook ideas, campaign hashtags, or audience analysis.',
    },
  ]);
  const [isLoading, setIsLoading] = React.useState(false);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;

    const userPrompt = prompt.trim();
    setPrompt('');
    setMessages((prev) => [...prev, { role: 'user', text: userPrompt }]);
    setIsLoading(true);

    setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `Based on your connected channels and high-performing content trends:\n\n1. Post short-form video on Reels & TikTok between 10 AM - 1 PM.\n2. Utilize LinkedIn document carousels for B2B thought leadership.\n3. Keep Instagram captions under 180 characters with 3 targeted niche hashtags.`,
        },
      ]);
      setIsLoading(false);
    }, 700);
  };

  return (
    <Drawer isOpen={isOpen} onClose={onClose} position="right" title="Voxera AI Strategist">
      <div className="flex flex-col h-[calc(100vh-140px)] justify-between space-y-4">
        {/* Chat Feed */}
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
                {m.role === 'assistant' ? '✨ Voxera AI' : 'You'}
              </div>
              <p className="whitespace-pre-wrap">{m.text}</p>
            </div>
          ))}

          {isLoading && (
            <div className="flex items-center gap-2 p-3 text-xs text-slate-400">
              <Spinner size="sm" color="primary" />
              <span>Analyzing campaign trends...</span>
            </div>
          )}
        </div>

        {/* Prompt Input */}
        <form onSubmit={handleSend} className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <Textarea
            placeholder="Ask AI for social media ideas, calendar plans, or caption advice..."
            rows={2}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="default" size="sm" type="submit" disabled={!prompt.trim() || isLoading}>
              Ask Assistant
            </Button>
          </div>
        </form>
      </div>
    </Drawer>
  );
}
