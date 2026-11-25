'use client';

import { PostStudio } from '../../../components/studio/post-studio';
import { StudioShell, useStudio } from '../../../components/studio/studio-shell';
import { studioApi } from '../../../lib/api/studios';
import { Button } from '@voxera/ui';
import { useI18n } from '../../../lib/i18n/provider';

function MastodonPosts() {
  const { accountId } = useStudio();
  const interact = (id: string, action: string) =>
    studioApi.post('mastodon', accountId, `posts/${encodeURIComponent(id)}/interact`, { action });
  return (
    <PostStudio
      listPath="posts"
      editable
      canDelete
      commentsPath={(id) => `posts/${id}/replies`}
      replyPath={(id) => `posts/${id}/reply`}
      replyTo="post"
      itemActions={(item) => (
        <>
          <Button size="sm" variant="outline" onClick={() => interact(item.id, 'reblog')}>Boost</Button>
          <Button size="sm" variant="outline" onClick={() => interact(item.id, 'favourite')}>Favourite</Button>
          <Button size="sm" variant="outline" onClick={() => interact(item.id, 'bookmark')}>Bookmark</Button>
        </>
      )}
    />
  );
}

export default function MastodonStudioPage() {
  const { t } = useI18n();
  return (
    <StudioShell provider="mastodon" providers={['mastodon']} title={t('studios.mastodonTitle')} description={t('studios.mastodonDescription')} storageKey="voxera.mastodon.account">
      <MastodonPosts />
    </StudioShell>
  );
}
