export interface TeamsAdaptiveCard {
  type: string;
  attachments: Array<{
    contentType: string;
    content: Record<string, any>;
  }>;
}

export class TeamsBotService {
  /**
   * Builds an Adaptive Card 1.5 payload for Microsoft Teams post approvals.
   */
  public buildTeamsApprovalCard(params: {
    requestId: string;
    organizationName: string;
    workspaceName: string;
    authorName: string;
    postText: string;
    scheduledAt: string;
    platforms: string[];
    thumbnailUrl?: string;
  }): TeamsAdaptiveCard {
    const body: any[] = [
      {
        type: 'TextBlock',
        size: 'Large',
        weight: 'Bolder',
        text: '🚀 New Post Approval Request',
        color: 'Accent',
      },
      {
        type: 'FactSet',
        facts: [
          { title: 'Organization:', value: params.organizationName },
          { title: 'Workspace:', value: params.workspaceName },
          { title: 'Author:', value: params.authorName },
          { title: 'Scheduled:', value: new Date(params.scheduledAt).toLocaleString() },
          { title: 'Platforms:', value: params.platforms.join(', ') },
        ],
      },
      {
        type: 'TextBlock',
        text: params.postText,
        wrap: true,
        fontType: 'Monospace',
      },
    ];

    if (params.thumbnailUrl) {
      body.push({
        type: 'Image',
        url: params.thumbnailUrl,
        size: 'Medium',
      });
    }

    return {
      type: 'message',
      attachments: [
        {
          contentType: 'application/vnd.microsoft.card.adaptive',
          content: {
            $schema: 'http://adaptivecards.io/schemas/adaptive-card.json',
            type: 'AdaptiveCard',
            version: '1.5',
            body,
            actions: [
              {
                type: 'Action.Submit',
                title: '✅ Approve Post',
                style: 'positive',
                data: {
                  action: 'approve',
                  requestId: params.requestId,
                },
              },
              {
                type: 'Action.Submit',
                title: '✏️ Request Changes',
                data: {
                  action: 'request_changes',
                  requestId: params.requestId,
                },
              },
              {
                type: 'Action.Submit',
                title: '❌ Reject',
                style: 'destructive',
                data: {
                  action: 'reject',
                  requestId: params.requestId,
                },
              },
            ],
          },
        },
      ],
    };
  }
}
