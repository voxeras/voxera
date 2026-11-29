import { Router } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { YoutubeController } from './youtube.controller';

const router: Router = Router();
const controller = new YoutubeController();
const read = requirePermission('social_accounts:read');
const write = requirePermission('content:update');

router.use(authenticate);
router.use(resolveTenantContext);

router.get('/:accountId/capabilities', read, controller.capabilities);
router.get('/:accountId/videos', read, controller.listVideos);
router.get('/:accountId/videos/:videoId', read, controller.getVideo);
router.patch('/:accountId/videos/:videoId', write, controller.updateVideo);
router.delete('/:accountId/videos/:videoId', write, controller.deleteVideo);
router.post('/:accountId/videos/:videoId/thumbnail', write, controller.setThumbnail);
router.get('/:accountId/categories', read, controller.listCategories);
router.get('/:accountId/languages', read, controller.listLanguages);

router.get('/:accountId/playlists', read, controller.listPlaylists);
router.post('/:accountId/playlists', write, controller.createPlaylist);
router.patch('/:accountId/playlists/:playlistId', write, controller.updatePlaylist);
router.delete('/:accountId/playlists/:playlistId', write, controller.deletePlaylist);
router.get('/:accountId/playlists/:playlistId/items', read, controller.listPlaylistItems);
router.post('/:accountId/playlists/:playlistId/items', write, controller.insertPlaylistItem);
router.patch('/:accountId/playlist-items/:itemId', write, controller.movePlaylistItem);
router.delete('/:accountId/playlist-items/:itemId', write, controller.deletePlaylistItem);

router.get('/:accountId/comments', read, controller.listComments);
router.post('/:accountId/comments/:commentId/moderate', write, controller.moderateComment);
router.post('/:accountId/comments/:commentId/reply', write, controller.replyToComment);
router.patch('/:accountId/comments/:commentId', write, controller.updateComment);
router.delete('/:accountId/comments/:commentId', write, controller.deleteComment);

router.get('/:accountId/analytics', read, controller.analytics);

router.get('/:accountId/videos/:videoId/captions', read, controller.listCaptions);
router.post('/:accountId/videos/:videoId/captions', write, controller.insertCaption);
router.patch('/:accountId/captions/:captionId', write, controller.updateCaption);
router.get('/:accountId/captions/:captionId/download', read, controller.downloadCaption);
router.delete('/:accountId/captions/:captionId', write, controller.deleteCaption);

router.get('/:accountId/channel', read, controller.getChannel);
router.patch('/:accountId/channel', write, controller.updateChannel);
router.post('/:accountId/channel/banner', write, controller.uploadBanner);
router.post('/:accountId/channel/watermark', write, controller.setWatermark);
router.delete('/:accountId/channel/watermark', write, controller.unsetWatermark);
router.get('/:accountId/sections', read, controller.listSections);
router.post('/:accountId/sections', write, controller.insertSection);
router.patch('/:accountId/sections/:sectionId', write, controller.updateSection);
router.delete('/:accountId/sections/:sectionId', write, controller.deleteSection);

router.get('/:accountId/broadcasts', read, controller.listBroadcasts);
router.post('/:accountId/broadcasts', write, controller.createBroadcast);
router.post('/:accountId/broadcasts/:broadcastId/transition', write, controller.transitionBroadcast);
router.delete('/:accountId/broadcasts/:broadcastId', write, controller.deleteBroadcast);
router.get('/:accountId/live-chat/:liveChatId/messages', read, controller.listChat);
router.post('/:accountId/live-chat/:liveChatId/messages', write, controller.sendChat);
router.delete('/:accountId/live-chat/messages/:messageId', write, controller.deleteChatMessage);
router.get('/:accountId/live-chat/:liveChatId/bans', read, controller.listBans);
router.post('/:accountId/live-chat/:liveChatId/bans', write, controller.banUser);
router.delete('/:accountId/live-chat/bans/:banId', write, controller.deleteBan);
router.get('/:accountId/live-chat/:liveChatId/moderators', read, controller.listModerators);
router.post('/:accountId/live-chat/:liveChatId/moderators', write, controller.addModerator);
router.delete('/:accountId/live-chat/moderators/:moderatorId', write, controller.deleteModerator);
router.get('/:accountId/super-chats', read, controller.listSuperChats);

router.get('/:accountId/subscriptions', read, controller.listSubscriptions);
router.post('/:accountId/subscriptions', write, controller.subscribe);
router.delete('/:accountId/subscriptions/:subscriptionId', write, controller.unsubscribe);
router.get('/:accountId/activities', read, controller.listActivities);
router.get('/:accountId/reporting', read, controller.reporting);
router.post('/:accountId/reporting/jobs', write, controller.createReportingJob);
router.post('/:accountId/reporting/sync', write, controller.syncReporting);
router.get('/:accountId/memberships', read, controller.memberships);

export const youtubeRoutes = router;
