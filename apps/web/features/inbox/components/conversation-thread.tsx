'use client';

import * as React from 'react';
import { Avatar, Badge, Button, Textarea, Spinner } from '@voxera/ui';
import { useConversationMessages, useSendMessage } from '../hooks/use-inbox';
import type { InboxConversation } from '../types/inbox.types';

export interface ConversationThreadProps {
  conversation: InboxConversation;
  onOpenCustomerDetails?: () => void;
}

export function ConversationThread({
  conversation,
  onOpenCustomerDetails,
}: ConversationThreadProps) {
  const { data: messages = [], isLoading } = useConversationMessages(conversation.id);
  const sendMessageMutation = useSendMessage();

  const [text, setText] = React.useState('');
  const [isInternalNote, setIsInternalNote] = React.useState(false);
  const messagesEndRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;

    const content = text.trim();
    setText('');
    try {
      await sendMessageMutation.mutateAsync({
        conversationId: conversation.id,
        content,
        isInternalNote,
      });
    } catch (err: any) {
      alert(err.message || 'Failed to send message');
    }
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-x border-slate-200 dark:border-slate-800">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 p-4 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <Avatar
            name={conversation.customer.name}
            src={conversation.customer.avatar}
            size="md"
          />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-bold text-slate-900 dark:text-white">
                {conversation.customer.name}
              </h2>
              <span className="text-[11px] text-slate-400 font-mono">
                {conversation.customer.handle}
              </span>
            </div>
            <span className="text-[11px] text-slate-400">
              via {conversation.socialAccountName}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onOpenCustomerDetails && (
            <Button
              variant="outline"
              size="sm"
              onClick={onOpenCustomerDetails}
              className="lg:hidden text-xs"
            >
              Details
            </Button>
          )}
          <Badge
            variant={conversation.status === 'open' ? 'primary' : 'outline'}
            size="sm"
            className="capitalize"
          >
            {conversation.status}
          </Badge>
        </div>
      </div>

      {/* Message Feed */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[300px] max-h-[calc(100vh-320px)]">
        {isLoading ? (
          <div className="flex h-full items-center justify-center">
            <Spinner size="md" color="primary" />
          </div>
        ) : (
          messages.map((msg: any) => {
            const isCustomer = msg.senderType === 'customer';
            const isNote = msg.isInternalNote;

            if (isNote) {
              return (
                <div
                  key={msg.id}
                  className="rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs dark:border-amber-900/50 dark:bg-amber-950/30"
                >
                  <div className="flex items-center justify-between text-[10px] text-amber-700 dark:text-amber-300 font-bold uppercase tracking-wider mb-1">
                    <span>Internal Note • {msg.senderName}</span>
                    <span>{new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <p className="text-slate-800 dark:text-slate-200">{msg.content}</p>
                </div>
              );
            }

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isCustomer ? 'items-start' : 'items-end'}`}
              >
                <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mb-1 px-1">
                  <span>{msg.senderName}</span>
                  <span>•</span>
                  <span>{new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>

                <div
                  className={`max-w-md rounded-2xl p-3.5 text-xs leading-relaxed shadow-xs ${
                    isCustomer
                      ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100 rounded-bl-xs'
                      : 'bg-primary-600 text-white rounded-br-xs'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Reply Input Bar */}
      <form onSubmit={handleSend} className="border-t border-slate-200 p-4 dark:border-slate-800 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsInternalNote(false)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                !isInternalNote
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Public Reply
            </button>
            <button
              type="button"
              onClick={() => setIsInternalNote(true)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                isInternalNote
                  ? 'bg-amber-500 text-white'
                  : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Internal Note 🔒
            </button>
          </div>
        </div>

        <Textarea
          placeholder={
            isInternalNote
              ? 'Add an internal note visible only to your teammates...'
              : `Reply directly to ${conversation.customer.name}...`
          }
          rows={2}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className={isInternalNote ? 'border-amber-300 focus:border-amber-500' : ''}
        />

        <div className="flex justify-end gap-2">
          <Button
            variant="default"
            size="sm"
            type="submit"
            disabled={!text.trim()}
            isLoading={sendMessageMutation.isPending}
            className="text-xs"
          >
            {isInternalNote ? 'Post Internal Note' : 'Send Message'}
          </Button>
        </div>
      </form>
    </div>
  );
}
