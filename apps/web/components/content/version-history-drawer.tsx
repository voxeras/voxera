'use client';

import * as React from 'react';
import { useContentVersions, useRestoreContentVersion } from '../../lib/query/hooks/use-content';
import { Drawer, Button, Spinner, Badge } from '@voxera/ui';
import { EMPTY_LIST } from '@/lib/query/empty';
import { notify } from '@/lib/feedback/notify';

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
    <Drawer isOpen={isOpen} onClose={onClose} title="Version Snapshot History" size="md">
      <div className="space-y-4">
        <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
          Every edit creates an immutable version snapshot. You can roll back to any prior version.
        </p>

        {isLoading ? (
          <div className="flex h-36 items-center justify-center">
            <Spinner size="md" color="primary" />
          </div>
        ) : versions.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            No version history recorded yet.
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
                        Version v{ver.version}
                      </span>
                      {isLatest && <Badge variant="primary" size="sm">Current</Badge>}
                    </div>
                    <span className="text-[11px] text-slate-400">
                      {new Date(ver.createdAt).toLocaleString()}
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
                        Restore v{ver.version}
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
