import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import { youtubeService } from './youtube.service';

export class YoutubeController extends BaseController {
  private tenant(req: Request) {
    if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
    return req.tenantContext;
  }

  capabilities = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.capabilities(organizationId, req.params.accountId));
    } catch (error) {
      next(error);
    }
  };

  listVideos = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(
        res,
        await youtubeService.listVideos(organizationId, req.params.accountId, {
          pageToken: req.query.pageToken as string | undefined,
          privacy: req.query.privacy as string | undefined,
        })
      );
    } catch (error) {
      next(error);
    }
  };

  getVideo = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.getVideo(organizationId, req.params.accountId, req.params.videoId));
    } catch (error) {
      next(error);
    }
  };

  updateVideo = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.updateVideo(organizationId, req.params.accountId, req.params.videoId, req.body));
    } catch (error) {
      next(error);
    }
  };

  deleteVideo = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.deleteVideo(organizationId, req.params.accountId, req.params.videoId));
    } catch (error) {
      next(error);
    }
  };

  setThumbnail = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.setThumbnail(organizationId, req.params.accountId, req.params.videoId, req.body));
    } catch (error) {
      next(error);
    }
  };

  listCategories = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.listCategories(organizationId, req.params.accountId, req.query.regionCode as string));
    } catch (error) {
      next(error);
    }
  };

  listLanguages = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.listLanguages(organizationId, req.params.accountId));
    } catch (error) {
      next(error);
    }
  };

  listPlaylists = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.listPlaylists(organizationId, req.params.accountId, req.query.pageToken as string));
    } catch (error) {
      next(error);
    }
  };

  createPlaylist = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.created(res, await youtubeService.createPlaylist(organizationId, req.params.accountId, req.body));
    } catch (error) {
      next(error);
    }
  };

  updatePlaylist = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.updatePlaylist(organizationId, req.params.accountId, req.params.playlistId, req.body));
    } catch (error) {
      next(error);
    }
  };

  deletePlaylist = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.deletePlaylist(organizationId, req.params.accountId, req.params.playlistId));
    } catch (error) {
      next(error);
    }
  };

  listPlaylistItems = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(
        res,
        await youtubeService.listPlaylistItems(
          organizationId,
          req.params.accountId,
          req.params.playlistId,
          req.query.pageToken as string
        )
      );
    } catch (error) {
      next(error);
    }
  };

  insertPlaylistItem = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.created(res, await youtubeService.insertPlaylistItem(organizationId, req.params.accountId, req.params.playlistId, req.body));
    } catch (error) {
      next(error);
    }
  };

  movePlaylistItem = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.movePlaylistItem(organizationId, req.params.accountId, req.params.itemId, req.body));
    } catch (error) {
      next(error);
    }
  };

  deletePlaylistItem = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.deletePlaylistItem(organizationId, req.params.accountId, req.params.itemId));
    } catch (error) {
      next(error);
    }
  };

  listComments = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.listComments(organizationId, req.params.accountId, req.query as any));
    } catch (error) {
      next(error);
    }
  };

  moderateComment = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(
        res,
        await youtubeService.moderateComment(
          organizationId,
          req.params.accountId,
          req.params.commentId,
          req.body.moderationStatus
        )
      );
    } catch (error) {
      next(error);
    }
  };

  updateComment = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.updateComment(organizationId, req.params.accountId, req.params.commentId, req.body.text));
    } catch (error) {
      next(error);
    }
  };

  deleteComment = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.deleteComment(organizationId, req.params.accountId, req.params.commentId));
    } catch (error) {
      next(error);
    }
  };

  replyToComment = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.created(res, await youtubeService.replyToComment(organizationId, req.params.accountId, req.params.commentId, req.body.text));
    } catch (error) {
      next(error);
    }
  };

  analytics = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId, workspaceId } = this.tenant(req);
      this.ok(res, await youtubeService.analytics(organizationId, workspaceId || '', req.params.accountId, req.query as any));
    } catch (error) {
      next(error);
    }
  };

  listCaptions = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.listCaptions(organizationId, req.params.accountId, req.params.videoId));
    } catch (error) {
      next(error);
    }
  };

  insertCaption = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.created(res, await youtubeService.insertCaption(organizationId, req.params.accountId, req.params.videoId, req.body));
    } catch (error) {
      next(error);
    }
  };

  updateCaption = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.updateCaption(organizationId, req.params.accountId, req.params.captionId, req.body));
    } catch (error) {
      next(error);
    }
  };

  downloadCaption = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(
        res,
        await youtubeService.downloadCaption(
          organizationId,
          req.params.accountId,
          req.params.captionId,
          req.query.format as string
        )
      );
    } catch (error) {
      next(error);
    }
  };

  deleteCaption = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.deleteCaption(organizationId, req.params.accountId, req.params.captionId));
    } catch (error) {
      next(error);
    }
  };

  getChannel = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.getChannel(organizationId, req.params.accountId));
    } catch (error) {
      next(error);
    }
  };

  updateChannel = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.updateChannel(organizationId, req.params.accountId, req.body));
    } catch (error) {
      next(error);
    }
  };

  uploadBanner = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.uploadBanner(organizationId, req.params.accountId, req.body));
    } catch (error) {
      next(error);
    }
  };

  setWatermark = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.setWatermark(organizationId, req.params.accountId, req.body));
    } catch (error) {
      next(error);
    }
  };

  unsetWatermark = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.unsetWatermark(organizationId, req.params.accountId));
    } catch (error) {
      next(error);
    }
  };

  listSections = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.listSections(organizationId, req.params.accountId));
    } catch (error) {
      next(error);
    }
  };

  insertSection = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.created(res, await youtubeService.insertSection(organizationId, req.params.accountId, req.body));
    } catch (error) {
      next(error);
    }
  };

  updateSection = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.updateSection(organizationId, req.params.accountId, req.params.sectionId, req.body));
    } catch (error) {
      next(error);
    }
  };

  deleteSection = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.deleteSection(organizationId, req.params.accountId, req.params.sectionId));
    } catch (error) {
      next(error);
    }
  };

  listBroadcasts = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.listBroadcasts(organizationId, req.params.accountId));
    } catch (error) {
      next(error);
    }
  };

  createBroadcast = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.created(res, await youtubeService.createBroadcast(organizationId, req.params.accountId, req.body));
    } catch (error) {
      next(error);
    }
  };

  transitionBroadcast = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(
        res,
        await youtubeService.transitionBroadcast(
          organizationId,
          req.params.accountId,
          req.params.broadcastId,
          req.body.broadcastStatus
        )
      );
    } catch (error) {
      next(error);
    }
  };

  deleteBroadcast = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.deleteBroadcast(organizationId, req.params.accountId, req.params.broadcastId));
    } catch (error) {
      next(error);
    }
  };

  listChat = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(
        res,
        await youtubeService.listChat(organizationId, req.params.accountId, req.params.liveChatId, req.query.pageToken as string)
      );
    } catch (error) {
      next(error);
    }
  };

  sendChat = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.created(res, await youtubeService.sendChat(organizationId, req.params.accountId, req.params.liveChatId, req.body.text));
    } catch (error) {
      next(error);
    }
  };

  deleteChatMessage = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.deleteChatMessage(organizationId, req.params.accountId, req.params.messageId));
    } catch (error) {
      next(error);
    }
  };

  listBans = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.listBans(organizationId, req.params.accountId, req.params.liveChatId));
    } catch (error) {
      next(error);
    }
  };

  banUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.created(
        res,
        await youtubeService.banUser(
          organizationId,
          req.params.accountId,
          req.params.liveChatId,
          req.body.channelId,
          req.body.type
        )
      );
    } catch (error) {
      next(error);
    }
  };

  deleteBan = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.deleteBan(organizationId, req.params.accountId, req.params.banId));
    } catch (error) {
      next(error);
    }
  };

  listModerators = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.listModerators(organizationId, req.params.accountId, req.params.liveChatId));
    } catch (error) {
      next(error);
    }
  };

  addModerator = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.created(
        res,
        await youtubeService.addModerator(organizationId, req.params.accountId, req.params.liveChatId, req.body.channelId)
      );
    } catch (error) {
      next(error);
    }
  };

  deleteModerator = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.deleteModerator(organizationId, req.params.accountId, req.params.moderatorId));
    } catch (error) {
      next(error);
    }
  };

  listSuperChats = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.listSuperChats(organizationId, req.params.accountId));
    } catch (error) {
      next(error);
    }
  };

  listSubscriptions = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.listSubscriptions(organizationId, req.params.accountId, req.query.pageToken as string));
    } catch (error) {
      next(error);
    }
  };

  subscribe = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.created(res, await youtubeService.subscribe(organizationId, req.params.accountId, req.body.channelId));
    } catch (error) {
      next(error);
    }
  };

  unsubscribe = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.unsubscribe(organizationId, req.params.accountId, req.params.subscriptionId));
    } catch (error) {
      next(error);
    }
  };

  listActivities = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.listActivities(organizationId, req.params.accountId));
    } catch (error) {
      next(error);
    }
  };

  reporting = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.reporting(organizationId, req.params.accountId));
    } catch (error) {
      next(error);
    }
  };

  createReportingJob = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.created(
        res,
        await youtubeService.createReportingJob(organizationId, req.params.accountId, req.body.reportTypeId, req.body.name)
      );
    } catch (error) {
      next(error);
    }
  };

  syncReporting = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.syncReportingForAccount(req.params.accountId, organizationId));
    } catch (error) {
      next(error);
    }
  };

  memberships = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = this.tenant(req);
      this.ok(res, await youtubeService.memberships(organizationId, req.params.accountId));
    } catch (error) {
      next(error);
    }
  };
}
