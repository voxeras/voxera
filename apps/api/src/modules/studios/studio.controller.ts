import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import {
  facebookStudio,
  instagramStudio,
  linkedinStudio,
  pinterestStudio,
  threadsStudio,
  tiktokStudio,
  xStudio,
} from './studio.service';
import {
  blueskyStudio,
  googleBusinessStudio,
  mastodonStudio,
  redditStudio,
  telegramStudio,
  whatsappStudio,
} from './extra-studio.service';

export class StudioController extends BaseController {
  private tenant(req: Request) {
    if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
    return req.tenantContext;
  }

  private handle(work: (organizationId: string, workspaceId: string, accountId: string, req: Request) => Promise<unknown>) {
    return async (req: Request, res: Response, next: NextFunction) => {
      try {
        const { organizationId, workspaceId } = this.tenant(req);
        this.ok(res, await work(organizationId, workspaceId || '', req.params.accountId, req));
      } catch (error) {
        next(error);
      }
    };
  }

  facebookCapabilities = this.handle((org, _ws, id) => facebookStudio.capabilities(org, id));
  facebookList = this.handle((org, _ws, id, req) => facebookStudio.list(org, id, req.query.pageToken as string));
  facebookUpdate = this.handle((org, _ws, id, req) => facebookStudio.update(org, id, req.params.postId, req.body.message));
  facebookDelete = this.handle((org, _ws, id, req) => facebookStudio.remove(org, id, req.params.postId));
  facebookComments = this.handle((org, _ws, id, req) => facebookStudio.comments(org, id, req.params.postId));
  facebookReply = this.handle((org, _ws, id, req) => facebookStudio.reply(org, id, req.params.commentId, req.body.message));
  facebookHide = this.handle((org, _ws, id, req) => facebookStudio.hide(org, id, req.params.commentId, Boolean(req.body.hidden)));
  facebookDeleteComment = this.handle((org, _ws, id, req) => facebookStudio.deleteComment(org, id, req.params.commentId));
  facebookInsights = this.handle((org, ws, id, req) => facebookStudio.insights(org, ws, id, req.query as any));

  instagramCapabilities = this.handle((org, _ws, id) => instagramStudio.capabilities(org, id));
  instagramList = this.handle((org, _ws, id, req) => instagramStudio.list(org, id, req.query.pageToken as string));
  instagramDelete = this.handle((org, _ws, id, req) => instagramStudio.remove(org, id, req.params.mediaId));
  instagramUpdate = this.handle((org, _ws, id, req) =>
    instagramStudio.updateCaption(org, id, req.params.mediaId, String(req.body.caption || req.body.message || ''))
  );
  instagramComments = this.handle((org, _ws, id, req) => instagramStudio.comments(org, id, req.params.mediaId));
  instagramReply = this.handle((org, _ws, id, req) => instagramStudio.reply(org, id, req.params.commentId, req.body.message));
  instagramHide = this.handle((org, _ws, id, req) => instagramStudio.hide(org, id, req.params.commentId, Boolean(req.body.hidden)));
  instagramDeleteComment = this.handle((org, _ws, id, req) => instagramStudio.deleteComment(org, id, req.params.commentId));
  instagramInsights = this.handle((org, ws, id, req) => instagramStudio.insights(org, ws, id, req.query as any));

  pinterestCapabilities = this.handle((org, _ws, id) => pinterestStudio.capabilities(org, id));
  pinterestPins = this.handle((org, _ws, id, req) => pinterestStudio.listPins(org, id, req.query.pageToken as string));
  pinterestUpdatePin = this.handle((org, _ws, id, req) => pinterestStudio.updatePin(org, id, req.params.pinId, req.body));
  pinterestDeletePin = this.handle((org, _ws, id, req) => pinterestStudio.deletePin(org, id, req.params.pinId));
  pinterestBoards = this.handle((org, _ws, id, req) => pinterestStudio.listBoards(org, id, req.query.pageToken as string));
  pinterestCreateBoard = this.handle(async (org, _ws, id, req) => {
    const created = await pinterestStudio.createBoard(org, id, req.body);
    return created;
  });
  pinterestUpdateBoard = this.handle((org, _ws, id, req) => pinterestStudio.updateBoard(org, id, req.params.boardId, req.body));
  pinterestDeleteBoard = this.handle((org, _ws, id, req) => pinterestStudio.deleteBoard(org, id, req.params.boardId));
  pinterestAnalytics = this.handle((org, ws, id, req) => pinterestStudio.analytics(org, ws, id, req.query as any));

  linkedinCapabilities = this.handle((org, _ws, id) => linkedinStudio.capabilities(org, id));
  linkedinList = this.handle((org, _ws, id) => linkedinStudio.list(org, id));
  linkedinDelete = this.handle((org, _ws, id, req) => linkedinStudio.remove(org, id, decodeURIComponent(req.params.postId)));
  linkedinComments = this.handle((org, _ws, id, req) => linkedinStudio.comments(org, id, decodeURIComponent(req.params.postId)));
  linkedinReply = this.handle((org, _ws, id, req) => linkedinStudio.reply(org, id, decodeURIComponent(req.params.postId), req.body.text));
  linkedinInsights = this.handle((org, ws, id, req) => linkedinStudio.insights(org, ws, id, req.query.refresh as string));

  xCapabilities = this.handle((org, _ws, id) => xStudio.capabilities(org, id));
  xList = this.handle((org, _ws, id, req) => xStudio.list(org, id, req.query.pageToken as string));
  xDelete = this.handle((org, _ws, id, req) => xStudio.remove(org, id, req.params.postId));
  xReply = this.handle((org, _ws, id, req) => xStudio.reply(org, id, req.params.postId, req.body.text));

  tiktokCapabilities = this.handle((org, _ws, id) => tiktokStudio.capabilities(org, id));
  tiktokList = this.handle((org, _ws, id, req) => tiktokStudio.list(org, id, req.query.pageToken as string));
  tiktokComments = this.handle((org, _ws, id, req) => tiktokStudio.comments(org, id, req.params.videoId));
  tiktokReply = this.handle((org, _ws, id, req) =>
    tiktokStudio.reply(
      org,
      id,
      req.params.commentId,
      req.body.message || req.body.text,
      req.body.videoId || req.body.video_id
    )
  );

  threadsCapabilities = this.handle((org, _ws, id) => threadsStudio.capabilities(org, id));
  threadsList = this.handle((org, _ws, id, req) => threadsStudio.list(org, id, req.query.pageToken as string));
  threadsDelete = this.handle((org, _ws, id, req) => threadsStudio.remove(org, id, req.params.postId));
  threadsReplies = this.handle((org, _ws, id, req) => threadsStudio.replies(org, id, req.params.postId));
  threadsReply = this.handle((org, _ws, id, req) => threadsStudio.reply(org, id, req.params.postId, req.body.text));
  threadsInsights = this.handle((org, ws, id, req) => threadsStudio.insights(org, ws, id, req.query as any));

  blueskyCapabilities = this.handle((org, _ws, id) => blueskyStudio.capabilities(org, id));
  blueskyList = this.handle((org, _ws, id, req) => blueskyStudio.list(org, id, req.query.pageToken as string));
  blueskyDelete = this.handle((org, _ws, id, req) => blueskyStudio.remove(org, id, req.params.postId));
  blueskyReply = this.handle((org, _ws, id, req) => blueskyStudio.reply(org, id, { ...req.body, uri: req.body.uri, cid: req.body.cid, text: req.body.text }));
  blueskyReact = this.handle((org, _ws, id, req) => blueskyStudio.react(org, id, req.body));

  redditCapabilities = this.handle((org, _ws, id) => redditStudio.capabilities(org, id));
  redditList = this.handle((org, _ws, id, req) => redditStudio.list(org, id, req.query.pageToken as string));
  redditComments = this.handle((org, _ws, id, req) => redditStudio.comments(org, id, req.params.postId));
  redditReply = this.handle((org, _ws, id, req) => redditStudio.reply(org, id, req.params.postId, req.body.text));
  redditEdit = this.handle((org, _ws, id, req) => redditStudio.edit(org, id, req.params.postId, req.body.text || req.body.message));
  redditDelete = this.handle((org, _ws, id, req) => redditStudio.remove(org, id, req.params.postId));
  redditVote = this.handle((org, _ws, id, req) => redditStudio.vote(org, id, req.params.postId, Number(req.body.dir)));
  redditModerate = this.handle((org, _ws, id, req) => redditStudio.moderate(org, id, req.body));

  googleBusinessCapabilities = this.handle((org, _ws, id) => googleBusinessStudio.capabilities(org, id));
  googleBusinessList = this.handle((org, _ws, id) => googleBusinessStudio.list(org, id));
  googleBusinessUpdate = this.handle((org, _ws, id, req) => googleBusinessStudio.update(org, id, decodeURIComponent(req.params.postId), req.body.summary || req.body.message));
  googleBusinessDelete = this.handle((org, _ws, id, req) => googleBusinessStudio.remove(org, id, decodeURIComponent(req.params.postId)));
  googleBusinessReviews = this.handle((org, _ws, id) => googleBusinessStudio.reviews(org, id));
  googleBusinessReply = this.handle((org, _ws, id, req) => googleBusinessStudio.reply(org, id, decodeURIComponent(req.params.reviewId), req.body.text));
  googleBusinessInsights = this.handle((org, ws, id, req) => googleBusinessStudio.insights(org, ws, id, req.query.refresh as string));

  mastodonCapabilities = this.handle((org, _ws, id) => mastodonStudio.capabilities(org, id));
  mastodonList = this.handle((org, _ws, id, req) => mastodonStudio.list(org, id, req.query.pageToken as string));
  mastodonReplies = this.handle((org, _ws, id, req) => mastodonStudio.replies(org, id, req.params.postId));
  mastodonReply = this.handle((org, _ws, id, req) => mastodonStudio.reply(org, id, req.params.postId, req.body.text));
  mastodonEdit = this.handle((org, _ws, id, req) => mastodonStudio.edit(org, id, req.params.postId, req.body.text || req.body.message));
  mastodonDelete = this.handle((org, _ws, id, req) => mastodonStudio.remove(org, id, req.params.postId));
  mastodonInteract = this.handle((org, _ws, id, req) => mastodonStudio.interact(org, id, req.params.postId, req.body.action));

  whatsappCapabilities = this.handle((org, _ws, id) => whatsappStudio.capabilities(org, id));
  whatsappConversations = this.handle((org, _ws, id) => whatsappStudio.conversations(org, id));
  whatsappTemplates = this.handle((org, _ws, id) => whatsappStudio.templates(org, id));
  whatsappTemplate = this.handle((org, _ws, id, req) => whatsappStudio.sendTemplate(org, id, req.body));

  telegramCapabilities = this.handle((org, _ws, id) => telegramStudio.capabilities(org, id));
  telegramList = this.handle((org, _ws, id) => telegramStudio.list(org, id));
  telegramEdit = this.handle((org, _ws, id, req) => telegramStudio.edit(org, id, req.params.postId, req.body.text || req.body.message));
  telegramDelete = this.handle((org, _ws, id, req) => telegramStudio.remove(org, id, req.params.postId));
  telegramPin = this.handle((org, _ws, id, req) => telegramStudio.pin(org, id, req.params.postId));
  telegramDiscussion = this.handle((org, _ws, id) => telegramStudio.discussion(org, id));
  telegramReply = this.handle((org, _ws, id, req) => telegramStudio.reply(org, id, req.params.postId, req.body.text));
}
