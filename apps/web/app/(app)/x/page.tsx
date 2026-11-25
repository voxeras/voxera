'use client';

import { PostStudio } from '../../../components/studio/post-studio';
import { StudioShell } from '../../../components/studio/studio-shell';
import { useI18n } from '../../../lib/i18n/provider';

export default function XStudioPage() {
  const { t } = useI18n();
  return (
    <StudioShell
      provider="x"
      providers={['x', 'twitter']}
      title={t('studios.xTitle')}
      description={t('studios.xDescription')}
      storageKey="voxera.x.account"
    >
      <p className="mb-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
        X does not offer caption edits, or deleting a post after it is published, for a normal app. You can still list posts and reply.
      </p>
      <PostStudio listPath="posts" replyPath={(id) => `posts/${id}/reply`} replyTo="post" />
    </StudioShell>
  );
}
