export type TriggerType =
  | 'publication.completed'
  | 'publication.failed'
  | 'approval.approved'
  | 'approval.rejected'
  | 'inbox.message_received'
  | 'listening.alert_triggered'
  | 'social.account_expired';

export type ConditionOperator = 'equals' | 'contains' | 'greater_than' | 'less_than' | 'matches_sentiment' | 'matches_intent';

export interface WorkflowCondition {
  id: string;
  field: string;
  operator: ConditionOperator;
  value: string | number;
}

export type ActionType =
  | 'send_notification'
  | 'assign_conversation'
  | 'change_priority'
  | 'add_tag'
  | 'call_webhook'
  | 'send_reply'
  | 'assign_round_robin'
  | 'ai_answer';

export interface WorkflowAction {
  id: string;
  type: ActionType;
  config: Record<string, unknown>;
}

export interface AutomationRule {
  id: string;
  name: string;
  description?: string;
  enabled: boolean;
  trigger: {
    type: TriggerType;
    config?: Record<string, unknown>;
  };
  conditions: WorkflowCondition[];
  actions: WorkflowAction[];
  stats?: {
    runsCount: number;
    successRate: number;
    lastRunAt?: string | null;
  };
  createdAt: string;
  updatedAt: string;
}

export interface AutomationExecutionRun {
  id: string;
  automationId: string;
  automationName: string;
  triggerEvent: string;
  status: 'succeeded' | 'failed' | 'running';
  stepsExecuted: number;
  totalSteps: number;
  durationMs: number;
  error?: string | null;
  createdAt: string;
}
