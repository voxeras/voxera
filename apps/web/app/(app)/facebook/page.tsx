'use client';

import { PostStudio } from '../../../components/studio/post-studio';
import { StudioShell } from '../../../components/studio/studio-shell';
import { useI18n } from '../../../lib/i18n/provider';

export default function FacebookStudioPage() {
  const { t } = useI18n();
  return (
    <StudioShell
      provider="facebook"
      providers={['facebook', 'meta']}
      title={t('studios.facebookTitle')}
      description={t('studios.facebookDescription')}
      storageKey="voxera.facebook.account"
    >
      <PostStudio
        listPath="posts"
        editable
        commentsPath={(id) => `posts/${id}/comments`}
        replyPath={(id) => `comments/${id}/reply`}
        hidePath={(id) => `comments/${id}/hide`}
        deleteCommentPath={(id) => `comments/${id}`}
        insights
        insightsParam="postId"
      />
    </StudioShell>
  );
}
