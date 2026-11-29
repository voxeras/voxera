import mongoose, { Schema, Document } from 'mongoose';

/** One step of a chatbot flow. `next` fields hold the id of the step to go to. */
export type ChatbotStep =
  | { id: string; type: 'message'; text: string; next: string | null }
  | { id: string; type: 'question'; text: string; options: Array<{ label: string; next: string | null }> }
  | { id: string; type: 'collect'; text: string; field: 'email' | 'phone' | 'name' | 'order' | 'text'; next: string | null }
  | { id: string; type: 'branch'; routes: Array<{ intent: string; next: string | null }>; defaultNext: string | null }
  | { id: string; type: 'lookup'; foundNext: string | null; notFoundNext: string | null }
  | { id: string; type: 'handoff'; text: string; tag: string | null }
  | { id: string; type: 'end'; text: string };

/**
 * A multi-step chatbot for direct messages. Starts on a keyword (or any new conversation),
 * asks questions, collects details and hands off to a person. Every reply is labelled automated.
 */
export interface IChatbotFlowDocument extends Document {
  organizationId: string;
  workspaceId: string;
  name: string;
  enabled: boolean;
  trigger: { type: 'keyword' | 'new_conversation'; keywords: string[]; providers: string[] };
  steps: ChatbotStep[];
  startStepId: string;
  /** Minutes to wait for the customer before handing the conversation to the team. */
  timeoutMinutes: number;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const ChatbotFlowSchema = new Schema<IChatbotFlowDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    enabled: { type: Boolean, default: false },
    trigger: {
      type: { type: String, enum: ['keyword', 'new_conversation'], default: 'keyword' },
      keywords: { type: [String], default: [] },
      providers: { type: [String], default: [] },
    },
    steps: { type: Schema.Types.Mixed, default: [] },
    startStepId: { type: String, required: true },
    timeoutMinutes: { type: Number, default: 60, min: 5, max: 1440 },
    createdBy: { type: String, required: true },
  },
  { timestamps: true, collection: 'chatbot_flows' }
);

export const ChatbotFlowModel = mongoose.model<IChatbotFlowDocument>('ChatbotFlow', ChatbotFlowSchema);
