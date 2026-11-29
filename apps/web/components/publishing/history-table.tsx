'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { ProviderBadge, PublicationStatusBadge, Button, EmptyState } from '@voxera/ui';
import { AttemptHistoryModal } from './attempt-history-modal';
import { publicationsApi } from '../../lib/api/publications';
import { PromotePanel } from '../ads/promote-panel';
import { fmt } from '../../lib/i18n/format';

export interface HistoryTableProps {
  publications: any[];
}

export function HistoryTable({
  publications,
  insightsById = {},
  clicksByCode = {},
}: HistoryTableProps & {
  insightsById?: Record<string, { reach?: number; likes?: number; comments?: number; error?: string }>;
  clicksByCode?: Record<string, number>;
}) {
  const { t } = useI18n();
  const [selectedPubId, setSelectedPubId] = React.useState<string | null>(null);
  const [copyNote, setCopyNote] = React.useState<string | null>(null);

  if (publications.length === 0) {
    return (
      <EmptyState
        title={t('ui.publishingHistoryTable.noPublicationHistory')}
        description="Completed, failed, and cancelled publication records will be logged here."
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
      {copyNote ? <p className="px-4 pt-3 text-xs text-slate-500">{copyNote}</p> : null}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3"><T k="ui.analyticsBenchmarks.platform" /></th>
              <th className="px-4 py-3"><T k="ui.publishingHistoryTable.contentSummary" /></th>
              <th className="px-4 py-3"><T k="int.status" /></th>
              <th className="px-4 py-3"><T k="ui.publishingHistoryTable.publishedAt" /></th>
              <th className="px-4 py-3"><T k="ui.publishingHistoryTable.results" /></th>
              <th className="px-4 py-3 text-right"><T k="cmd.actions" /></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {publications.map((pub) => {
              const previewText = pub.platformContent?.text || pub.contentItemId?.content?.text || 'Post copy';
              const publishedTime = pub.publishedAt ? fmt.dateTime(pub.publishedAt) : 'N/A';

              const stored = pub.publicationMetadata?.insights || pub.publicationMetadata?.metrics;
              const live = insightsById[pub._id];
              const reach = live?.reach ?? stored?.reach ?? stored?.impressions ?? stored?.videoViews;
              const likes = live?.likes ?? stored?.likes;
              const comments = live?.comments ?? stored?.comments;
              const linkCode = typeof pub.publicationMetadata?.linkCode === 'string' ? pub.publicationMetadata.linkCode : '';
              const clicks = linkCode && Object.prototype.hasOwnProperty.call(clicksByCode, linkCode) ? clicksByCode[linkCode] : null;
              const resultText = live?.error
                ? live.error
                : reach != null || likes != null || comments != null
                  ? `${fmt.number(Number(reach || 0))} reach · ${fmt.number(Number(likes || 0))} likes · ${fmt.number(Number(comments || 0))} comments`
                  : 'No results yet';
              const resultWithClicks = clicks == null ? resultText : `${resultText} · ${fmt.number(clicks)} clicks`;

              return (
                <tr key={pub._id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <ProviderBadge provider={pub.provider} />
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900 dark:text-white max-w-xs truncate">
                    {previewText}
                  </td>
                  <td className="px-4 py-3">
                    <PublicationStatusBadge status={pub.status} />
                  </td>
                  <td className="px-4 py-3 text-slate-500 dark:text-slate-400">
                    {publishedTime}
                  </td>
                  <td className="px-4 py-3 text-slate-500 dark:text-slate-400">{resultWithClicks}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      {pub.providerPostUrl && (
                        <a
                          href={pub.providerPostUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-primary-600 hover:underline font-semibold"
                        >
                          <T k="ui.publishingHistoryTable.viewLivePost" />
                        </a>
                      )}
                      <PromotePanel
                        provider={pub.provider === 'twitter' ? 'x' : pub.provider}
                        sourceId={pub.providerPublicationId || ''}
                        sourceLabel={previewText}
                        publicationId={pub.status === 'published' ? pub._id : undefined}
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-[11px]"
                        onClick={() => {
                          setCopyNote(null);
                          publicationsApi
                            .copyDraft({
                              socialProviderAccountId: pub.socialProviderAccountId,
                              targetType: pub.targetType,
                              provider: pub.provider,
                              content: pub.content,
                              mediaAssetIds: pub.mediaAssetIds,
                            })
                            .then(() => setCopyNote('Copied. It is waiting on the calendar.'))
                            .catch((err: any) => setCopyNote(err.message || 'The post could not be copied.'));
                        }}
                      >
                        <T k="ui.influencers.copy" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedPubId(pub._id)}
                        className="text-[11px]"
                      >
                        <T k="ui.publishingHistoryTable.logs" />
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {selectedPubId && (
        <AttemptHistoryModal
          isOpen={Boolean(selectedPubId)}
          onClose={() => setSelectedPubId(null)}
          publicationId={selectedPubId}
        />
      )}
    </div>
  );
}
