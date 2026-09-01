import { createHmac } from 'crypto';
import { PublicationModel } from '../../database/models/publication.model';
import { ApprovalRequestModel } from '../../database/models/approval-request.model';
import { AuditLogModel } from '../../database/models/audit-log.model';

export interface SlackBlockKitCard {
  text: string;
  blocks: any[];
}

export class SlackBotService {
  /**
   * Verifies Slack incoming webhook signature using HMAC-SHA256.
   */
  public verifySlackSignature(
    signingSecret: string,
    signature: string,
    timestamp: string,
    rawBody: string
  ): boolean {
    if (!signingSecret || !signature || !timestamp) return false;
    const fiveMinutesAgo = Math.floor(Date.now() / 1000) - 60 * 5;
    if (parseInt(timestamp, 10) < fiveMinutesAgo) return false;

    const sigBasestring = `v0:${timestamp}:${rawBody}`;
    const mySignature = `v0=${createHmac('sha256', signingSecret).update(sigBasestring).digest('hex')}`;
    return mySignature === signature;
  }

  /**
   * Builds an interactive Slack Block Kit card for Post Approval requests.
   */
  public buildApprovalBlockKitCard(params: {
    requestId: string;
    organizationName: string;
    workspaceName: string;
    authorName: string;
    postText: string;
    scheduledAt: string;
    platforms: string[];
    thumbnailUrl?: string;
  }): SlackBlockKitCard {
    const blocks: any[] = [
      {
        type: 'header',
        text: {
          type: 'plain_text',
          text: '🚀 New Post Approval Request',
          emoji: true,
        },
      },
      {
        type: 'section',
        fields: [
          { type: 'mrkdwn', text: `*Organization:*\n${params.organizationName}` },
          { type: 'mrkdwn', text: `*Workspace:*\n${params.workspaceName}` },
          { type: 'mrkdwn', text: `*Author:*\n${params.authorName}` },
          { type: 'mrkdwn', text: `*Scheduled For:*\n${new Date(params.scheduledAt).toLocaleString()}` },
        ],
      },
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*Target Platforms:* ${params.platforms.map((p) => `\`${p}\``).join(' ')}\n\n*Draft Post Content:*\n> ${params.postText.replace(/\n/g, '\n> ')}`,
        },
      },
    ];

    if (params.thumbnailUrl) {
      blocks.push({
        type: 'image',
        image_url: params.thumbnailUrl,
        alt_text: 'Post media preview',
      });
    }

    blocks.push({
      type: 'actions',
      block_id: `approval_actions_${params.requestId}`,
      elements: [
        {
          type: 'button',
          text: { type: 'plain_text', text: '✅ Approve Post', emoji: true },
          style: 'primary',
          value: JSON.stringify({ requestId: params.requestId, action: 'approve' }),
          action_id: 'btn_approve_post',
        },
        {
          type: 'button',
          text: { type: 'plain_text', text: '✏️ Request Changes', emoji: true },
          value: JSON.stringify({ requestId: params.requestId, action: 'request_changes' }),
          action_id: 'btn_request_changes',
        },
        {
          type: 'button',
          text: { type: 'plain_text', text: '❌ Reject', emoji: true },
          style: 'danger',
          value: JSON.stringify({ requestId: params.requestId, action: 'reject' }),
          action_id: 'btn_reject_post',
        },
      ],
    });

    return {
      text: `New post approval request from ${params.authorName}`,
      blocks,
    };
  }

  /**
   * Builds an emergency crisis alert card with 1-click pause all.
   */
  public buildCrisisAlertCard(params: {
    organizationName: string;
    sentimentScore: number;
    sampleTrigger: string;
    organizationId: string;
  }): SlackBlockKitCard {
    return {
      text: `🚨 High Negative Sentiment Alert for ${params.organizationName}`,
      blocks: [
        {
          type: 'header',
          text: { type: 'plain_text', text: '🚨 Social Sentiment Crisis Alert', emoji: true },
        },
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*Organization:* ${params.organizationName}\n*Negative Sentiment Index:* \`${(params.sentimentScore * 100).toFixed(1)}%\`\n*Detected Spike:* ${params.sampleTrigger}`,
          },
        },
        {
          type: 'actions',
          elements: [
            {
              type: 'button',
              text: { type: 'plain_text', text: '🚨 Pause All Scheduled Posts (Kill-Switch)', emoji: true },
              style: 'danger',
              value: JSON.stringify({ organizationId: params.organizationId, action: 'pause_all' }),
              action_id: 'btn_crisis_pause_all',
            },
          ],
        },
      ],
    };
  }

  /**
   * Handles Slack Slash Commands (/voxera).
   */
  public async handleSlashCommand(params: {
    command: string;
    text: string;
    userId: string;
    userName: string;
    organizationId: string;
  }): Promise<{ response_type: 'in_channel' | 'ephemeral'; text: string; blocks?: any[] }> {
    const subCommand = params.text.trim().toLowerCase();

    if (subCommand === 'pause-all') {
      const result = await PublicationModel.updateMany(
        { organizationId: params.organizationId, status: 'scheduled' },
        { $set: { status: 'queued', 'validation.errors': [{ message: 'Emergency pause via Slack Kill-Switch' }] } }
      );

      await AuditLogModel.create({
        organizationId: params.organizationId,
        actor: { id: params.userId, name: params.userName, email: `${params.userName}@slack.user` },
        action: 'emergency_kill_switch.activated',
        resourceType: 'publishing',
        resourceId: 'all_queued',
        details: { trigger: 'slack_command', modifiedCount: result.modifiedCount },
      });

      return {
        response_type: 'in_channel',
        text: `🚨 *EMERGENCY KILL-SWITCH TRIGGERED by @${params.userName}*\nAll ${result.modifiedCount} scheduled publications have been paused immediately.`,
      };
    }

    if (subCommand === 'resume-all') {
      const result = await PublicationModel.updateMany(
        { organizationId: params.organizationId, status: 'queued' },
        { $set: { status: 'scheduled' } }
      );

      return {
        response_type: 'in_channel',
        text: `✅ *Publishing Resumed by @${params.userName}*\n${result.modifiedCount} publications returned to scheduled queue.`,
      };
    }

    if (subCommand === 'queue') {
      const items = await PublicationModel.find({
        organizationId: params.organizationId,
        status: 'scheduled',
      })
        .sort({ scheduledAtUtc: 1 })
        .limit(5);

      if (items.length === 0) {
        return {
          response_type: 'ephemeral',
          text: '📅 No scheduled publications in queue.',
        };
      }

      const queueList = items
        .map(
          (item, i) =>
            `${i + 1}. *[${item.provider.toUpperCase()}]* Scheduled for ${new Date(item.scheduledAtUtc || Date.now()).toLocaleString()}`
        )
        .join('\n');

      return {
        response_type: 'ephemeral',
        text: `📅 *Upcoming Scheduled Queue (Next 5 Posts):*\n${queueList}`,
      };
    }

    return {
      response_type: 'ephemeral',
      text: `👋 *Voxera Bot Commands:*\n• \`/voxera queue\` — View upcoming scheduled publications\n• \`/voxera pause-all\` — Emergency Pause All scheduled posts\n• \`/voxera resume-all\` — Resume paused posts\n• \`/voxera stats\` — Quick performance summary`,
    };
  }

  /**
   * Handles Interactive Block Actions (button clicks).
   */
  public async handleInteractiveAction(payload: any): Promise<any> {
    const action = payload.actions?.[0];
    if (!action) return { ok: true };

    const value = JSON.parse(action.value || '{}');

    if (action.action_id === 'btn_approve_post') {
      await ApprovalRequestModel.findByIdAndUpdate(value.requestId, {
        $set: { status: 'approved', decidedAt: new Date() },
      });
      return {
        replace_original: true,
        text: `✅ *Post Approved by @${payload.user?.name || 'team member'}!* The publication has been scheduled.`,
      };
    }

    if (action.action_id === 'btn_reject_post') {
      await ApprovalRequestModel.findByIdAndUpdate(value.requestId, {
        $set: { status: 'rejected', decidedAt: new Date() },
      });
      return {
        replace_original: true,
        text: `❌ *Post Rejected by @${payload.user?.name || 'team member'}.*`,
      };
    }

    if (action.action_id === 'btn_crisis_pause_all') {
      await PublicationModel.updateMany(
        { organizationId: value.organizationId, status: 'scheduled' },
        { $set: { status: 'queued' } }
      );
      return {
        replace_original: true,
        text: `🚨 *Emergency Kill-Switch Triggered!* All publishing is now paused.`,
      };
    }

    return { ok: true };
  }
}
