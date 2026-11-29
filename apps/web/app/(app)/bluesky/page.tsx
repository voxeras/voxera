'use client';

import { T } from '@/components/i18n/t';
import { PostStudio } from '../../../components/studio/post-studio';
import { StudioShell, useStudio } from '../../../components/studio/studio-shell';
import { studioApi } from '../../../lib/api/studios';
import { Button } from '@voxera/ui';
import { useI18n } from '../../../lib/i18n/provider';

function BlueskyPosts() {
  const { accountId } = useStudio();
  return (
    <PostStudio
      listPath="posts"
      canDelete
      commentsEnabled={false}
      replyPath={(id) => `posts/${id}/reply`}
      replyTo="post"
      itemActions={(item) => (
        <>
          <Button size="sm" variant="outline" onClick={() => studioApi.post('bluesky', accountId, 'react', { action: 'like', uri: item.uri, cid: item.cid })}>
            <T k="ui.bluesky.like" />
          </Button>
          <Button size="sm" variant="outline" onClick={() => studioApi.post('bluesky', accountId, 'react', { action: 'repost', uri: item.uri, cid: item.cid })}>
            <T k="ui.bluesky.repost" />
          </Button>
        </>
      )}
    />
  );
}

export default function BlueskyStudioPage() {
  const { t } = useI18n();
  return (
    <StudioShell provider="bluesky" providers={['bluesky']} title={t('studios.blueskyTitle')} description={t('studios.blueskyDescription')} storageKey="voxera.bluesky.account">
      <BlueskyPosts />
    </StudioShell>
  );
}
