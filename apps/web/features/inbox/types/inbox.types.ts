export type ConversationStatus = 'open' | 'pending' | 'resolved' | 'closed';
export type ConversationPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface InboxCustomer {
  id: string;
  name: string;
  handle: string;
  avatar?: string;
  email?: string;
  phone?: string;
  bio?: string;
  location?: string;
  tags: string[];
  notes: string[];
}

export interface InboxMessage {
  id: string;
  conversationId: string;
  senderType: 'customer' | 'agent' | 'system';
  senderName: string;
  senderAvatar?: string;
  content: string;
  isInternalNote?: boolean;
  attachments?: {
    type: 'image' | 'video' | 'file';
    url: string;
  }[];
  createdAt: string;
}

export interface InboxConversation {
  id: string;
  provider: string; // instagram, facebook, twitter, linkedin, etc.
  socialAccountName: string;
  customer: InboxCustomer;
  lastMessage: string;
  lastMessageAt: string;
  status: ConversationStatus;
  priority: ConversationPriority;
  unread: boolean;
  assignedTo?: {
    id: string;
    name: string;
    avatar?: string;
  } | null;
  assignedToUserId?: string | null;
  providerConversationId?: string;
  commentHidden?: boolean;
  /** Reply-time target for the oldest unanswered message, if targets are on. */
  slaDueAt?: string | null;
  slaBreachedAt?: string | null;
  tags: string[];
}

export interface InboxContact {
  id: string;
  contactId?: string;
  name: string;
  handle: string;
  email?: string | null;
  company?: string | null;
  stage?: 'open' | 'pending' | 'waiting' | 'resolved';
  tags: string[];
  notes: string[];
  openCount: number;
  conversationCount: number;
  lastMessageAt: string;
  conversationId: string;
  cases?: Array<{
    id: string;
    status: string;
    priority: string;
    assignedToUserId: string | null;
    dueAt: string | null;
    lastMessageText: string;
  }>;
}

export interface SavedReply {
  id: string;
  shortcut: string;
  title: string;
  content: string;
}
