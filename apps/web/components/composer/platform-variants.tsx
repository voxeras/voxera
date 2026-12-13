'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { ProviderBadge, Button, Textarea, Badge } from '@voxera/ui';
import { PROVIDER_CAPABILITIES } from '@voxera/constants';
import type { SocialProviderAccount } from '@voxera/types';
import { useI18n } from '../../lib/i18n/provider';

export interface PlatformVariantsProps {
  accounts: SocialProviderAccount[];
  selectedAccountIds: string[];
  onToggleAccount: (accountId: string) => void;
  baseText: string;
  variants: Record<string, { text?: string; mediaIds?: string[]; providerSpecific?: Record<string, unknown> }>;
  onUpdateVariantText: (provider: string, text: string) => void;
  onResetVariant: (provider: string) => void;
}

export function PlatformVariants({
  accounts,
  selectedAccountIds,
  onToggleAccount,
  baseText,
  variants,
  onUpdateVariantText,
  onResetVariant,
}: PlatformVariantsProps) {
  const { t } = useI18n();
  const [activeTabProvider, setActiveTabProvider] = React.useState<string>('all');

  const selectedAccounts = accounts.filter((a) => selectedAccountIds.includes(a._id));
  const distinctSelectedProviders = Array.from(new Set(selectedAccounts.map((a) => a.provider)));

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
      <div>
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
          <T k="ui.composerPlatformVariants.targetSocialChannels" />
        </h3>
        <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
          <T k="ui.composerPlatformVariants.selectTheSocialAccountsTo" />
        </p>
      </div>

      {/* Account toggle buttons */}
      <div className="flex flex-wrap gap-2">
        {accounts.length === 0 ? (
          <p className="text-xs text-slate-400">
            <T k="ui.composerPlatformVariants.noSocialAccountsConnectedTo" />
          </p>
        ) : (
          accounts.map((acc) => {
            const isSelected = selectedAccountIds.includes(acc._id);
            return (
              <button
                key={acc._id}
                type="button"
                onClick={() => onToggleAccount(acc._id)}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                  isSelected
                    ? 'border-primary-600 bg-primary-50 text-primary-900 dark:border-primary-500 dark:bg-primary-950/50 dark:text-primary-200 shadow-xs'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <ProviderBadge provider={acc.provider} />
                <span className="font-semibold">{acc.displayName || acc.username}</span>
                {isSelected && (
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary-600 text-[10px] text-white">
                    ✓
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>

      {/* Platform Variant Customization Tabs */}
      {distinctSelectedProviders.length > 0 && (
        <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 dark:text-white">
              <T k="ui.composerPlatformVariants.platformSpecificCustomizations" />
            </span>
            <span className="text-[11px] text-slate-400">
              <T k="ui.composerPlatformVariants.overrideCopyForIndividualNetworks" />
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setActiveTabProvider('all')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activeTabProvider === 'all'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              <T k="ui.composerPlatformVariants.baseUniversal" />
            </button>
            {distinctSelectedProviders.map((p) => {
              const hasOverride = variants[p]?.text !== undefined;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setActiveTabProvider(p)}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition ${
                    activeTabProvider === p
                      ? 'bg-primary-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                  }`}
                >
                  <ProviderBadge provider={p} />
                  {p}
                  {hasOverride && <span className="h-1.5 w-1.5 rounded-full bg-accent-400" />}
                </button>
              );
            })}
          </div>

          {/* Active variant editor */}
          {activeTabProvider !== 'all' && (
            <div className="mt-3 space-y-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-950/40">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold capitalize text-slate-700 dark:text-slate-300">
                  {activeTabProvider}{' '}<T k="ui.composerPlatformVariants.customCopy" />
                </span>
                {variants[activeTabProvider]?.text !== undefined ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onResetVariant(activeTabProvider)}
                    className="text-[11px]"
                  >
                    <T k="ui.composerPlatformVariants.resetToUniversalCopy" />
                  </Button>
                ) : (
                  <Badge variant="outline"><T k="ui.composerPlatformVariants.inheritingUniversalCopy" /></Badge>
                )}
              </div>

              <Textarea
                placeholder={t('platformVariants.customizeCopySpecificallyFor', { network: String(activeTabProvider) })}
                value={variants[activeTabProvider]?.text ?? baseText}
                onChange={(e) => onUpdateVariantText(activeTabProvider, e.target.value)}
                rows={3}
              />

              {/* Provider character limits reminder */}
              {PROVIDER_CAPABILITIES[activeTabProvider as keyof typeof PROVIDER_CAPABILITIES] && (
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>
                    <T k="ui.composerPlatformVariants.limit" />{' '}{PROVIDER_CAPABILITIES[activeTabProvider as keyof typeof PROVIDER_CAPABILITIES].maxTextLength} characters
                  </span>
                  <span>
                    <T k="ui.composerPlatformVariants.current" />{' '}{(variants[activeTabProvider]?.text ?? baseText).length} characters
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
