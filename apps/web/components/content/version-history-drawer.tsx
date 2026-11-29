'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useContentVersions, useRestoreContentVersion } from '../../lib/query/hooks/use-content';
import { Drawer, Button, Spinner, Badge } from '@voxera/ui';
import { EMPTY_LIST } from '@/lib/query/empty';
import { notify } from '@/lib/feedback/notify';
import { fmt } from '../../lib/i18n/format';

export interface VersionHistoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  contentId: string;
}

export function VersionHistoryDrawer({
  isOpen,
  onClose,
  contentId,
}: VersionHistoryDrawerProps) {
  const { t } = useI18n();
  const { data: versions = EMPTY_LIST, isLoading } = useContentVersions(contentId);
  const restoreMutation = useRestoreContentVersion();
  const [restoringVersion, setRestoringVersion] = React.useState<number | null>(null);

  const handleRestore = async (version: number) => {
    try {
      setRestoringVersion(version);
      await restoreMutation.mutateAsync({
        contentId,
        version,
        changeReason: `Restored to version v${version} via web frontend`,
      });
      setRestoringVersion(null);
      onClose();
    } catch (err: any) {
      setRestoringVersion(null);
      notify.error(err.message || 'Failed to restore version');
    }
  };

  return (
    <Drawer isOpen={isOpen} onClose={onClose} title={t('ui.versionHistoryDrawer.versionSnapshotHistory')} size="md">
      <div className="space-y-4">
        <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
          <T k="ui.versionHistoryDrawer.everyEditCreatesAnImmutable" />
        </p>

        {isLoading ? (
          <div className="flex h-36 items-center justify-center">
            <Spinner size="md" color="primary" />
          </div>
        ) : versions.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            <T k="ui.versionHistoryDrawer.noVersionHistoryRecordedYet" />
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {versions.map((ver: any, index: number) => {
              const isLatest = index === 0;

              return (
                <div key={ver._id || ver.version} className="space-y-2 py-3.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        <T k="ui.versionHistoryDrawer.versionV" />{ver.version}
                      </span>
                      {isLatest && <Badge variant="primary" size="sm"><T k="ui.versionHistoryDrawer.current" /></Badge>}
                    </div>
                    <span className="text-[11px] text-slate-400">
                      {fmt.dateTime(ver.createdAt)}
                    </span>
                  </div>

                  {ver.changeReason && (
                    <p className="text-[11px] font-medium text-slate-500 italic">
                      "{ver.changeReason}"
                    </p>
                  )}

                  <div className="rounded-lg bg-slate-50 p-2.5 text-xs text-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
                    <p className="line-clamp-3">{ver.snapshot?.text || 'No text'}</p>
                  </div>

                  {!isLatest && (
                    <div className="flex justify-end pt-1">
                      <Button
                        variant="outline"
                        size="sm"
                        isLoading={restoringVersion === ver.version}
                        onClick={() => handleRestore(ver.version)}
                        className="text-[11px]"
                      >
                        <T k="ui.versionHistoryDrawer.restoreV" />{ver.version}
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Drawer>
  );
}
