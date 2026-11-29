'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useMediaList } from '../../lib/query/hooks/use-media';
import { MediaUploader } from './media-uploader';
import { MediaGrid } from './media-grid';
import { Dialog, Tabs, Button, Spinner, EmptyState } from '@voxera/ui';
import type { MediaAssetRecord } from '../../lib/api/media';
import { EMPTY_LIST } from '@/lib/query/empty';

export interface MediaPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (assets: MediaAssetRecord[]) => void;
  selectedAssetIds?: string[];
  maxSelect?: number;
}

export function MediaPickerModal({
  isOpen,
  onClose,
  onSelect,
  selectedAssetIds = [],
  maxSelect = 10,
}: MediaPickerModalProps) {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = React.useState('library');
  const [selected, setSelected] = React.useState<MediaAssetRecord[]>([]);
  const { data: assets = EMPTY_LIST, isLoading } = useMediaList();

  React.useEffect(() => {
    if (isOpen) {
      const alreadySelected = assets.filter((a) => selectedAssetIds.includes(a._id));
      setSelected(alreadySelected);
    }
  }, [isOpen, assets, selectedAssetIds]);

  const handleSelectAsset = (asset: MediaAssetRecord) => {
    const isSelected = selected.some((a) => a._id === asset._id);
    if (isSelected) {
      setSelected(selected.filter((a) => a._id !== asset._id));
    } else {
      if (maxSelect === 1) {
        setSelected([asset]);
      } else if (selected.length < maxSelect) {
        setSelected([...selected, asset]);
      }
    }
  };

  const handleConfirm = () => {
    onSelect(selected);
    onClose();
  };

  const tabs = [
    { id: 'library', label: `Media Library (${assets.length})` },
    { id: 'upload', label: 'Upload New' },
  ];

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={t('ui.mediaPickerModal.selectMediaAssets')}
      description="Choose images or videos from your library or upload new files."
      size="xl"
    >
      <div className="space-y-4">
        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} variant="pills" />

        {activeTab === 'library' && (
          <div className="max-h-[400px] min-h-[250px] overflow-y-auto pr-1">
            {isLoading ? (
              <div className="flex h-48 items-center justify-center">
                <Spinner size="md" color="primary" />
              </div>
            ) : assets.length === 0 ? (
              <EmptyState
                title={t('ui.mediaPickerModal.noMediaAssetsYet')}
                description="Upload assets to start using them across your social posts."
                action={{
                  label: 'Upload First Media',
                  onClick: () => setActiveTab('upload'),
                }}
              />
            ) : (
              <MediaGrid
                assets={assets}
                selectedIds={selected.map((a) => a._id)}
                onSelectAsset={handleSelectAsset}
                selectable
              />
            )}
          </div>
        )}

        {activeTab === 'upload' && (
          <div className="py-4">
            <MediaUploader
              onUploadComplete={(asset) => {
                if (asset) {
                  setSelected((prev) => [...prev, asset]);
                  setActiveTab('library');
                }
              }}
            />
          </div>
        )}

        <div className="flex items-center justify-between border-t border-slate-200 pt-4 dark:border-slate-800">
          <span className="text-xs text-slate-500">
            {selected.length} of {maxSelect} items selected
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={onClose}>
              <T k="feedback.cancel" />
            </Button>
            <Button variant="default" size="sm" onClick={handleConfirm} disabled={selected.length === 0}>
              <T k="ui.mediaPickerModal.attachSelected" />{selected.length})
            </Button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
