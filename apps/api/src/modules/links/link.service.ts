import { randomBytes } from 'crypto';
import { ShortLinkModel } from '../../database/models/short-link.model';
import { OrganizationModel } from '../../database/models/organization.model';
import { WorkspaceModel } from '../../database/models/workspace.model';
import { BadRequestError } from '../../common/errors/bad-request-error';
import { NotFoundError } from '../../common/errors/not-found-error';
import { config } from '../../config';
import { getPublicBranding } from '../organizations/branding.service';

function httpDestination(url: string) {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new BadRequestError('Only http and https links can be tracked.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new BadRequestError('Only http and https links can be tracked.');
  }
  return parsed.toString();
}

export class LinkService {
  async create(organizationId: string, workspaceId: string | null, url: string) {
    const destination = httpDestination(url);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const code = randomBytes(9).toString('base64url');
      try {
        const link = await ShortLinkModel.create({
          code,
          organizationId,
          workspaceId,
          destination,
          clicks: 0,
        });
        return {
          code: link.code,
          url: `${config.appUrl}/r/${link.code}`,
          clicks: 0,
        };
      } catch (error) {
        const duplicate = (error as { code?: number }).code === 11000;
        if (!duplicate || attempt === 2) throw error;
      }
    }
    throw new BadRequestError('A short link could not be created.');
  }

  async open(code: string) {
    const link = await ShortLinkModel.findOne({ code });
    if (!link) throw new NotFoundError('Link not found');
    const destination = httpDestination(link.destination);
    await ShortLinkModel.updateOne({ code }, { $inc: { clicks: 1 } });
    return destination;
  }

  async bioPage(orgSlug: string, workspaceSlug: string) {
    const organization = await OrganizationModel.findOne({ slug: orgSlug.toLowerCase(), deletedAt: null });
    if (!organization) throw new NotFoundError('Link page not found');
    const workspace = await WorkspaceModel.findOne({
      organizationId: organization._id.toString(),
      slug: workspaceSlug.toLowerCase(),
      deletedAt: null,
    });
    if (!workspace) throw new NotFoundError('Link page not found');
    const links = Array.isArray(workspace.settings?.bioLinks) ? workspace.settings.bioLinks : [];
    const codes = links.map((link) => link.code).filter(Boolean);
    const counts = await this.counts(organization._id.toString(), codes);
    const clicks = new Map(counts.map((item) => [item.code, item.clicks]));
    return {
      workspaceName: workspace.name,
      color: workspace.color,
      branding: await getPublicBranding(organization._id.toString()),
      bioText: workspace.settings?.bioText || '',
      avatarUrl: workspace.settings?.bioAvatarUrl || '',
      socials: Array.isArray(workspace.settings?.bioSocials) ? workspace.settings.bioSocials : [],
      links: links
        .filter((link) => link?.title && link?.code)
        .map((link) => ({
          title: link.title,
          url: `${config.appUrl}/r/${link.code}`,
          clicks: clicks.get(link.code) || 0,
        })),
    };
  }

  async counts(organizationId: string, codes: string[]) {
    if (codes.length === 0) return [];
    const links = await ShortLinkModel.find({
      organizationId,
      code: { $in: codes.slice(0, 50) },
    }).lean();
    return links.map((link) => ({ code: link.code, clicks: link.clicks || 0 }));
  }
}

export const linkService = new LinkService();
