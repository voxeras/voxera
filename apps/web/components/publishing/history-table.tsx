'use client';

import * as React from 'react';
import { ProviderBadge, PublicationStatusBadge, Button, EmptyState } from '@voxera/ui';
import { AttemptHistoryModal } from './attempt-history-modal';

export interface HistoryTableProps {
  publications: any[];
}

export function HistoryTable({ publications }: HistoryTableProps) {
  const [selectedPubId, setSelectedPubId] = React.useState<string | null>(null);

  if (publications.length === 0) {
    return (
      <EmptyState
        title="No Publication History"
        description="Completed, failed, and cancelled publication records will be logged here."
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3">Platform</th>
              <th className="px-4 py-3">Content Summary</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Published At</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {publications.map((pub) => {
              const previewText = pub.platformContent?.text || pub.contentItemId?.content?.text || 'Post copy';
              const publishedTime = pub.publishedAt ? new Date(pub.publishedAt).toLocaleString() : 'N/A';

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
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      {pub.providerPostUrl && (
                        <a
                          href={pub.providerPostUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-primary-600 hover:underline font-semibold"
                        >
                          View Live Post ↗
                        </a>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedPubId(pub._id)}
                        className="text-[11px]"
                      >
                        Logs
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
