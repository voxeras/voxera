import { ContentItemModel } from '../../database/models/content-item.model';
import { PublicationModel } from '../../database/models/publication.model';
import { AiService } from '../ai/ai.service';
import { contentService } from '../content/content.service';
import { BadRequestError } from '../../common/errors/bad-request-error';
import type { TenantContext } from '@voxera/types';

export class IdeasService {
  async list(organizationId: string, workspaceId: string) {
    const publishedIds = await PublicationModel.distinct('contentItemId', {
      organizationId,
      workspaceId,
      status: 'published',
      deletedAt: null,
    });
    const drafts = await ContentItemModel.find({
      organizationId,
      workspaceId,
      status: 'draft',
      deletedAt: null,
      _id: { $nin: publishedIds },
    })
      .sort({ updatedAt: -1 })
      .limit(40);
    return drafts.map((item) => ({
      id: item._id.toString(),
      title: item.title,
      notes: item.notes,
      text: (item.metadata as { text?: string } | undefined)?.text || item.notes || '',
      updatedAt: item.updatedAt?.toISOString(),
    }));
  }

  async generate(organizationId: string, _workspaceId: string, userId: string, tenantContext: TenantContext, prompt: string) {
    if (!prompt.trim()) throw new BadRequestError('Write a prompt first.');
    const result = await new AiService().generate(organizationId, userId, prompt, { maxTokens: 400 });
    const text = String(result.content || '').trim();
    if (!text) return { text: '', saved: null };
    const saved = await contentService.createContentItem(userId, tenantContext, {
      title: text.slice(0, 80),
      contentType: 'draft',
      notes: text,
      tags: [],
      labels: [],
      metadata: { text, source: 'ideas' },
    });
    return { text, saved: { id: saved._id.toString(), title: saved.title } };
  }
}

export const ideasService = new IdeasService();
