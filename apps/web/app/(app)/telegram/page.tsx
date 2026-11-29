'use client';

import { T } from '@/components/i18n/t';
import { PostStudio } from '../../../components/studio/post-studio';
import { StudioShell, useStudio } from '../../../components/studio/studio-shell';
import { studioApi } from '../../../lib/api/studios';
import { Button } from '@voxera/ui';
import { useI18n } from '../../../lib/i18n/provider';

function TelegramPosts() {
  const { accountId, capabilities } = useStudio();
  return (
    <div className="space-y-4">
      {capabilities?.memberCount != null ? <p className="text-sm text-slate-500">{capabilities.memberCount} members</p> : null}
      <PostStudio
        listPath="posts"
        editable
        canDelete
        commentsPath={capabilities?.linkedChatId ? () => 'posts/channel/replies' : undefined}
        replyPath={(id) => `posts/${id}/reply`}
        replyTo="post"
        commentsEnabled={Boolean(capabilities?.linkedChatId)}
        itemActions={(item) => (
          <Button size="sm" variant="outline" onClick={() => studioApi.post('telegram', accountId, `posts/${encodeURIComponent(item.id)}/pin`, {})}>
            <T k="ui.pinterest.pin" />
          </Button>
        )}
      />
    </div>
  );
}

export default function TelegramStudioPage() {
  const { t } = useI18n();
  return (
    <StudioShell provider="telegram" providers={['telegram']} title={t('studios.telegramTitle')} description={t('studios.telegramDescription')} storageKey="voxera.telegram.account">
      <TelegramPosts />
    </StudioShell>
  );
}
