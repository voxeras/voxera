'use client';

import { T } from '@/components/i18n/t';
import { PostStudio } from '../../../components/studio/post-studio';
import { StudioShell, useStudio } from '../../../components/studio/studio-shell';
import { studioApi } from '../../../lib/api/studios';
import { Button } from '@voxera/ui';
import { useI18n } from '../../../lib/i18n/provider';

function RedditPosts() {
  const { accountId, capabilities } = useStudio();
  const moderated: string[] = capabilities?.moderated || [];
  return (
    <PostStudio
      listPath="posts"
      editable
      canDelete
      commentsPath={(id) => `posts/${id}/comments`}
      replyPath={(id) => `posts/${id}/reply`}
      replyTo="comment"
      itemActions={(item) => {
        const canModerate = moderated.includes(String(item.subreddit || '').toLowerCase());
        return (
          <>
            <Button size="sm" variant="outline" onClick={() => studioApi.post('reddit', accountId, `posts/${encodeURIComponent(item.id)}/vote`, { dir: 1 })}><T k="ui.reddit.upvote" /></Button>
            <Button size="sm" variant="outline" onClick={() => studioApi.post('reddit', accountId, `posts/${encodeURIComponent(item.id)}/vote`, { dir: -1 })}><T k="ui.reddit.downvote" /></Button>
            {canModerate ? (
              <>
                <Button size="sm" variant="outline" onClick={() => studioApi.post('reddit', accountId, 'moderate', { action: 'approve', id: item.id })}><T k="ui.reddit.approve" /></Button>
                <Button size="sm" variant="outline" onClick={() => studioApi.post('reddit', accountId, 'moderate', { action: 'remove', id: item.id })}><T k="common.remove" /></Button>
                <Button size="sm" variant="outline" onClick={() => studioApi.post('reddit', accountId, 'moderate', { action: 'distinguish', id: item.id })}><T k="ui.reddit.distinguish" /></Button>
                <Button size="sm" variant="outline" onClick={() => studioApi.post('reddit', accountId, 'moderate', { action: 'sticky', id: item.id })}><T k="ui.reddit.sticky" /></Button>
                <Button size="sm" variant="outline" onClick={() => studioApi.post('reddit', accountId, 'moderate', { action: 'lock', id: item.id })}><T k="ui.reddit.lock" /></Button>
              </>
            ) : null}
          </>
        );
      }}
    />
  );
}

export default function RedditStudioPage() {
  const { t } = useI18n();
  return (
    <StudioShell provider="reddit" providers={['reddit']} title={t('studios.redditTitle')} description={t('studios.redditDescription')} storageKey="voxera.reddit.account">
      <RedditPosts />
    </StudioShell>
  );
}
