'use client';

import * as React from 'react';
import { Button, Select } from '@voxera/ui';

export interface AiComposerToolsProps {
  currentText: string;
  onApplyText: (newText: string) => void;
}

export function AiComposerTools({ currentText, onApplyText }: AiComposerToolsProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const [tone, setTone] = React.useState('engaging');
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [generatedResult, setGeneratedResult] = React.useState<string | null>(null);

  const handleGenerate = () => {
    setIsGenerating(true);
    setGeneratedResult(null);

    setTimeout(() => {
      let result = currentText;
      if (tone === 'engaging') {
        result = `✨ ${currentText.trim()} \n\nWhat are your thoughts on this? Drop a comment below! 👇 #growth #marketing`;
      } else if (tone === 'professional') {
        result = `Executive Update: ${currentText.trim()}\n\nKey takeaways demonstrate significant operational efficiency gains across multi-channel environments. #Enterprise #Leadership`;
      } else if (tone === 'concise') {
        result = currentText.slice(0, 140).trim() + '...';
      }
      setGeneratedResult(result);
      setIsGenerating(false);
    }, 600);
  };

  const handleSuggestHashtags = () => {
    setIsGenerating(true);
    setTimeout(() => {
      setGeneratedResult(`${currentText.trim()}\n\n#socialmedia #marketingtips #growthhack #tech2026 #voxera`);
      setIsGenerating(false);
    }, 400);
  };

  return (
    <div className="rounded-2xl border border-primary-100 bg-primary-50/40 p-4 dark:border-primary-900/50 dark:bg-primary-950/20 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm">✨</span>
          <span className="text-xs font-bold text-primary-900 dark:text-primary-100">
            Voxera AI Writing Assistant
          </span>
        </div>
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="text-xs font-semibold text-primary-700 dark:text-primary-300 hover:underline"
        >
          {isOpen ? 'Hide AI Tools' : 'Show AI Tools'}
        </button>
      </div>

      {isOpen && (
        <div className="space-y-3 pt-2">
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={tone}
              onChange={(e: any) => setTone(e.target.value)}
              options={[
                { value: 'engaging', label: 'Tone: Engaging & Viral' },
                { value: 'professional', label: 'Tone: Professional / B2B' },
                { value: 'concise', label: 'Tone: Short & Punchy' },
              ]}
              className="w-48 text-xs"
            />

            <Button
              variant="default"
              size="sm"
              onClick={handleGenerate}
              isLoading={isGenerating}
              className="text-xs"
            >
              Rewrite Post
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={handleSuggestHashtags}
              isLoading={isGenerating}
              className="text-xs"
            >
              Add Hashtags #
            </Button>
          </div>

          {generatedResult && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs space-y-3 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between text-[10px] uppercase font-bold text-slate-400">
                <span>AI Proposed Rewrite</span>
                <span>Non-destructive Diff</span>
              </div>
              <p className="whitespace-pre-wrap text-slate-800 dark:text-slate-200">
                {generatedResult}
              </p>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setGeneratedResult(null)}
                  className="text-xs"
                >
                  Discard
                </Button>
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => {
                    onApplyText(generatedResult);
                    setGeneratedResult(null);
                  }}
                  className="text-xs font-bold"
                >
                  Apply to Composer
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
