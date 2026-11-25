'use client';

import { PostStudio } from '../../../components/studio/post-studio';
import { StudioShell } from '../../../components/studio/studio-shell';
import { useI18n } from '../../../lib/i18n/provider';

export default function LinkedInStudioPage() {
  const { t } = useI18n();
  return (
    <StudioShell
      provider="linkedin"
      providers={['linkedin']}
      title={t('studios.linkedinTitle')}
      description={t('studios.linkedinDescription')}
      storageKey="voxera.linkedin.account"
    >
      <PostStudio
        listPath="posts"
        commentsPath={(id) => `posts/${id}/comments`}
        replyPath={(id) => `posts/${id}/reply`}
        replyTo="post"
        insights
      />
    </StudioShell>
  );
}
