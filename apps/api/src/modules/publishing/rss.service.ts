import { WorkspaceModel } from '../../database/models/workspace.model';
import { SocialProviderAccountModel } from '../../database/models/social-provider-account.model';
import { ContentItemModel } from '../../database/models/content-item.model';
import { PublicationModel } from '../../database/models/publication.model';
import { contentService } from '../content/content.service';
import { publicationService } from '../publications/publication.service';
import type { TenantContext } from '@voxera/types';

function rssTenant(organizationId: string, workspaceId: string, userId: string): TenantContext {
  return {
    userId,
    email: '',
    organizationId,
    workspaceId,
    orgRole: 'admin',
    workspaceRole: 'manager',
    permissions: [],
    requestId: `rss_${Date.now()}`,
  };
}

function tagText(block: string, name: string) {
  const match = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i'));
  if (!match) return '';
  return match[1]
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function parseFeed(xml: string) {
  return xml
    .split(/<item[\s>]/i)
    .slice(1)
    .slice(0, 20)
    .map((block) => {
      const title = tagText(block, 'title');
      const link = tagText(block, 'link');
      const guid = tagText(block, 'guid') || link;
      return { title, link, guid };
    })
    .filter((item) => item.title && item.guid);
}

export async function ingestRssFeeds() {
  const workspaces = await WorkspaceModel.find({
    deletedAt: null,
    'settings.rssFeeds.0': { $exists: true },
  });
  let created = 0;
  for (const workspace of workspaces) {
    const feeds = workspace.settings?.rssFeeds || [];
    const seen = new Set(workspace.settings?.rssSeen || []);
    let changed = false;
    for (const feed of feeds) {
      if (feed.paused || !feed.url || !feed.socialProviderAccountId) continue;
      let items: Array<{ title: string; link: string; guid: string }> = [];
      try {
        const response = await fetch(feed.url, { signal: AbortSignal.timeout(8000) });
        if (!response.ok) continue;
        items = parseFeed(await response.text());
      } catch {
        continue;
      }
      const account = await SocialProviderAccountModel.findOne({
        _id: feed.socialProviderAccountId,
        organizationId: workspace.organizationId,
        deletedAt: null,
      });
      if (!account?.createdBy) continue;
      const tenant = rssTenant(workspace.organizationId, workspace._id.toString(), account.createdBy);
      for (const item of items) {
        const key = `${feed.url}:${item.guid}`;
        if (seen.has(key)) continue;
        const text = [item.title, item.link].filter(Boolean).join('\n');
        try {
          const content = await contentService.createContentItem(account.createdBy, tenant, {
            title: item.title.slice(0, 200),
            contentType: 'post',
            labels: [],
            tags: [],
            notes: null,
            metadata: { source: 'rss', guid: item.guid, url: feed.url },
          });
          const publication = await publicationService.createPublication(account.createdBy, tenant, content._id.toString(), {
            socialProviderAccountId: feed.socialProviderAccountId,
            targetType: 'post',
            content: { text, hashtags: [], linkUrl: item.link || null },
            mediaAssetIds: [],
            thread: [],
            providerOptions: {},
            publicationMetadata: { queue: 'evergreen' },
          });
          if (publication.status !== 'valid') {
            await PublicationModel.updateOne({ _id: publication._id }, { $set: { deletedAt: new Date() } });
            await ContentItemModel.updateOne({ _id: content._id }, { $set: { deletedAt: new Date() } });
          } else {
            created += 1;
          }
          seen.add(key);
          changed = true;
        } catch {
          continue;
        }
      }
    }
    if (changed) {
      const rssSeen = Array.from(seen).slice(-500);
      await WorkspaceModel.updateOne({ _id: workspace._id }, { $set: { 'settings.rssSeen': rssSeen } });
    }
  }
  return { created };
}
