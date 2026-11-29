import { Router } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { StudioController } from './studio.controller';

function studioRouter(): Router {
  const router = Router();
  router.use(authenticate);
  router.use(resolveTenantContext);
  return router;
}

const read = requirePermission('social_accounts:read');
const write = requirePermission('content:update');
const controller = new StudioController();

export const facebookStudioRoutes = studioRouter();
facebookStudioRoutes.get('/:accountId/capabilities', read, controller.facebookCapabilities);
facebookStudioRoutes.get('/:accountId/posts', read, controller.facebookList);
facebookStudioRoutes.patch('/:accountId/posts/:postId', write, controller.facebookUpdate);
facebookStudioRoutes.delete('/:accountId/posts/:postId', write, controller.facebookDelete);
facebookStudioRoutes.get('/:accountId/posts/:postId/comments', read, controller.facebookComments);
facebookStudioRoutes.post('/:accountId/comments/:commentId/reply', write, controller.facebookReply);
facebookStudioRoutes.post('/:accountId/comments/:commentId/hide', write, controller.facebookHide);
facebookStudioRoutes.delete('/:accountId/comments/:commentId', write, controller.facebookDeleteComment);
facebookStudioRoutes.get('/:accountId/insights', read, controller.facebookInsights);

export const instagramStudioRoutes = studioRouter();
instagramStudioRoutes.get('/:accountId/capabilities', read, controller.instagramCapabilities);
instagramStudioRoutes.get('/:accountId/media', read, controller.instagramList);
instagramStudioRoutes.patch('/:accountId/media/:mediaId', write, controller.instagramUpdate);
instagramStudioRoutes.delete('/:accountId/media/:mediaId', write, controller.instagramDelete);
instagramStudioRoutes.get('/:accountId/media/:mediaId/comments', read, controller.instagramComments);
instagramStudioRoutes.post('/:accountId/comments/:commentId/reply', write, controller.instagramReply);
instagramStudioRoutes.post('/:accountId/comments/:commentId/hide', write, controller.instagramHide);
instagramStudioRoutes.delete('/:accountId/comments/:commentId', write, controller.instagramDeleteComment);
instagramStudioRoutes.get('/:accountId/insights', read, controller.instagramInsights);

export const pinterestStudioRoutes = studioRouter();
pinterestStudioRoutes.get('/:accountId/capabilities', read, controller.pinterestCapabilities);
pinterestStudioRoutes.get('/:accountId/pins', read, controller.pinterestPins);
pinterestStudioRoutes.patch('/:accountId/pins/:pinId', write, controller.pinterestUpdatePin);
pinterestStudioRoutes.delete('/:accountId/pins/:pinId', write, controller.pinterestDeletePin);
pinterestStudioRoutes.get('/:accountId/boards', read, controller.pinterestBoards);
pinterestStudioRoutes.post('/:accountId/boards', write, controller.pinterestCreateBoard);
pinterestStudioRoutes.patch('/:accountId/boards/:boardId', write, controller.pinterestUpdateBoard);
pinterestStudioRoutes.delete('/:accountId/boards/:boardId', write, controller.pinterestDeleteBoard);
pinterestStudioRoutes.get('/:accountId/analytics', read, controller.pinterestAnalytics);

export const linkedinStudioRoutes = studioRouter();
linkedinStudioRoutes.get('/:accountId/capabilities', read, controller.linkedinCapabilities);
linkedinStudioRoutes.get('/:accountId/posts', read, controller.linkedinList);
linkedinStudioRoutes.delete('/:accountId/posts/:postId', write, controller.linkedinDelete);
linkedinStudioRoutes.get('/:accountId/posts/:postId/comments', read, controller.linkedinComments);
linkedinStudioRoutes.post('/:accountId/posts/:postId/reply', write, controller.linkedinReply);
linkedinStudioRoutes.get('/:accountId/insights', read, controller.linkedinInsights);

export const xStudioRoutes = studioRouter();
xStudioRoutes.get('/:accountId/capabilities', read, controller.xCapabilities);
xStudioRoutes.get('/:accountId/posts', read, controller.xList);
xStudioRoutes.delete('/:accountId/posts/:postId', write, controller.xDelete);
xStudioRoutes.post('/:accountId/posts/:postId/reply', write, controller.xReply);

export const tiktokStudioRoutes = studioRouter();
tiktokStudioRoutes.get('/:accountId/capabilities', read, controller.tiktokCapabilities);
tiktokStudioRoutes.get('/:accountId/videos', read, controller.tiktokList);
tiktokStudioRoutes.get('/:accountId/videos/:videoId/comments', read, controller.tiktokComments);
tiktokStudioRoutes.post('/:accountId/comments/:commentId/reply', write, controller.tiktokReply);

export const threadsStudioRoutes = studioRouter();
threadsStudioRoutes.get('/:accountId/capabilities', read, controller.threadsCapabilities);
threadsStudioRoutes.get('/:accountId/posts', read, controller.threadsList);
threadsStudioRoutes.delete('/:accountId/posts/:postId', write, controller.threadsDelete);
threadsStudioRoutes.get('/:accountId/posts/:postId/replies', read, controller.threadsReplies);
threadsStudioRoutes.post('/:accountId/posts/:postId/reply', write, controller.threadsReply);
threadsStudioRoutes.get('/:accountId/insights', read, controller.threadsInsights);

export const blueskyStudioRoutes = studioRouter();
blueskyStudioRoutes.get('/:accountId/capabilities', read, controller.blueskyCapabilities);
blueskyStudioRoutes.get('/:accountId/posts', read, controller.blueskyList);
blueskyStudioRoutes.delete('/:accountId/posts/:postId', write, controller.blueskyDelete);
blueskyStudioRoutes.post('/:accountId/posts/:postId/reply', write, controller.blueskyReply);
blueskyStudioRoutes.post('/:accountId/react', write, controller.blueskyReact);

export const redditStudioRoutes = studioRouter();
redditStudioRoutes.get('/:accountId/capabilities', read, controller.redditCapabilities);
redditStudioRoutes.get('/:accountId/posts', read, controller.redditList);
redditStudioRoutes.get('/:accountId/posts/:postId/comments', read, controller.redditComments);
redditStudioRoutes.post('/:accountId/posts/:postId/reply', write, controller.redditReply);
redditStudioRoutes.patch('/:accountId/posts/:postId', write, controller.redditEdit);
redditStudioRoutes.delete('/:accountId/posts/:postId', write, controller.redditDelete);
redditStudioRoutes.post('/:accountId/posts/:postId/vote', write, controller.redditVote);
redditStudioRoutes.post('/:accountId/moderate', write, controller.redditModerate);

export const googleBusinessStudioRoutes = studioRouter();
googleBusinessStudioRoutes.get('/:accountId/capabilities', read, controller.googleBusinessCapabilities);
googleBusinessStudioRoutes.get('/:accountId/posts', read, controller.googleBusinessList);
googleBusinessStudioRoutes.patch('/:accountId/posts/:postId', write, controller.googleBusinessUpdate);
googleBusinessStudioRoutes.delete('/:accountId/posts/:postId', write, controller.googleBusinessDelete);
googleBusinessStudioRoutes.get('/:accountId/reviews', read, controller.googleBusinessReviews);
googleBusinessStudioRoutes.post('/:accountId/reviews/:reviewId/reply', write, controller.googleBusinessReply);
googleBusinessStudioRoutes.get('/:accountId/insights', read, controller.googleBusinessInsights);

export const mastodonStudioRoutes = studioRouter();
mastodonStudioRoutes.get('/:accountId/capabilities', read, controller.mastodonCapabilities);
mastodonStudioRoutes.get('/:accountId/posts', read, controller.mastodonList);
mastodonStudioRoutes.get('/:accountId/posts/:postId/replies', read, controller.mastodonReplies);
mastodonStudioRoutes.post('/:accountId/posts/:postId/reply', write, controller.mastodonReply);
mastodonStudioRoutes.patch('/:accountId/posts/:postId', write, controller.mastodonEdit);
mastodonStudioRoutes.delete('/:accountId/posts/:postId', write, controller.mastodonDelete);
mastodonStudioRoutes.post('/:accountId/posts/:postId/interact', write, controller.mastodonInteract);

export const whatsappStudioRoutes = studioRouter();
whatsappStudioRoutes.get('/:accountId/capabilities', read, controller.whatsappCapabilities);
whatsappStudioRoutes.get('/:accountId/conversations', read, controller.whatsappConversations);
whatsappStudioRoutes.get('/:accountId/templates', read, controller.whatsappTemplates);
whatsappStudioRoutes.post('/:accountId/templates/send', write, controller.whatsappTemplate);

export const telegramStudioRoutes = studioRouter();
telegramStudioRoutes.get('/:accountId/capabilities', read, controller.telegramCapabilities);
telegramStudioRoutes.get('/:accountId/posts', read, controller.telegramList);
telegramStudioRoutes.patch('/:accountId/posts/:postId', write, controller.telegramEdit);
telegramStudioRoutes.delete('/:accountId/posts/:postId', write, controller.telegramDelete);
telegramStudioRoutes.post('/:accountId/posts/:postId/pin', write, controller.telegramPin);
telegramStudioRoutes.get('/:accountId/posts/:postId/replies', read, controller.telegramDiscussion);
telegramStudioRoutes.post('/:accountId/posts/:postId/reply', write, controller.telegramReply);
