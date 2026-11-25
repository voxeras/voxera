'use client';

import { PostStudio } from '../../../components/studio/post-studio';
import { StudioShell } from '../../../components/studio/studio-shell';
import { useI18n } from '../../../lib/i18n/provider';

export default function ThreadsStudioPage() {
  const { t } = useI18n();
  return (
    <StudioShell
      provider="threads"
      providers={['threads']}
      title={t('studios.threadsTitle')}
      description={t('studios.threadsDescription')}
      storageKey="voxera.threads.account"
    >
      <PostStudio
        listPath="posts"
        commentsPath={(id) => `posts/${id}/replies`}
        replyPath={(id) => `posts/${id}/reply`}
        replyTo="post"
        insights
        insightsParam="postId"
      />
    </StudioShell>
  );
}
