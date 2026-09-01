export type TriggerType =
  | 'publication_completed'
  | 'publication_failed'
  | 'new_comment'
  | 'new_message'
  | 'mention_detected'
  | 'approval_completed'
  | 'approval_rejected'
  | 'performance_threshold';

export type ConditionOperator = 'equals' | 'contains' | 'greater_than' | 'less_than' | 'matches_sentiment';

export interface WorkflowCondition {
  id: string;
  field: string;
  operator: ConditionOperator;
  value: string | number;
}

export type ActionType =
  | 'assign_conversation'
  | 'send_notification'
  | 'create_draft'
  | 'tag_customer'
  | 'send_webhook'
  | 'delay';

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
