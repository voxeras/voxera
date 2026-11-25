'use client';

import { PostStudio } from '../../../components/studio/post-studio';
import { StudioShell } from '../../../components/studio/studio-shell';
import { useI18n } from '../../../lib/i18n/provider';

export default function InstagramStudioPage() {
  const { t } = useI18n();
  return (
    <StudioShell
      provider="instagram"
      providers={['instagram']}
      title={t('studios.instagramTitle')}
      description={t('studios.instagramDescription')}
      storageKey="voxera.instagram.account"
    >
      <PostStudio
        listPath="media"
        commentsPath={(id) => `media/${id}/comments`}
        replyPath={(id) => `comments/${id}/reply`}
        hidePath={(id) => `comments/${id}/hide`}
        deleteCommentPath={(id) => `comments/${id}`}
        editable
        insights
        insightsParam="mediaId"
        layout="grid"
      />
    </StudioShell>
  );
}
