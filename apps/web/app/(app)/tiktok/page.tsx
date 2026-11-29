'use client';

import { T } from '@/components/i18n/t';
import { PostStudio } from '../../../components/studio/post-studio';
import { StudioShell, useStudio } from '../../../components/studio/studio-shell';
import { useI18n } from '../../../lib/i18n/provider';

function TikTokBody() {
  const { capabilities } = useStudio();
  return (
    <>
    <p className="mb-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
      <T k="ui.tiktok.tiktokDoesNotOfferCaption" />
    </p>
    <PostStudio
      listPath="videos"
      canDelete={false}
      commentsEnabled={Boolean(capabilities?.comments)}
      commentsPath={(id) => `videos/${id}/comments`}
      replyPath={(id) => `comments/${id}/reply`}
    />
    </>
  );
}

export default function TikTokStudioPage() {
  const { t } = useI18n();
  return (
    <StudioShell
      provider="tiktok"
      providers={['tiktok']}
      title={t('studios.tiktokTitle')}
      description={t('studios.tiktokDescription')}
      storageKey="voxera.tiktok.account"
    >
      <TikTokBody />
    </StudioShell>
  );
}
