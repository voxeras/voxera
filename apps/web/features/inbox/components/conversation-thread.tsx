'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { Avatar, Badge, Button, Textarea, Spinner } from '@voxera/ui';
import { useConversationMessages, useSendMessage } from '../hooks/use-inbox';
import type { InboxConversation, SavedReply } from '../types/inbox.types';
import { inboxApi } from '../../../lib/api/inbox';
import { useAuthStore } from '../../../lib/auth/auth-store';
import { useTenantStore } from '../../../lib/tenant/tenant-store';
import { useWorkspaceMembers } from '../../../lib/query/hooks/use-workspaces';
import { EMPTY_LIST } from '@/lib/query/empty';
import { notify } from '@/lib/feedback/notify';
import { fmt } from '../../../lib/i18n/format';

function messageTime(message: { sentAt?: string; createdAt?: string }) {
  const value = message.sentAt || message.createdAt;
  const parsed = value ? new Date(value) : null;
  return parsed && !Number.isNaN(parsed.getTime()) ? parsed : null;
}

function replyTimeLabel(messages: Array<{ direction?: string; senderType?: string; isInternalNote?: boolean; sentAt?: string; createdAt?: string }>) {
  const incoming = messages.find((message) => {
    if (message.isInternalNote) return false;
    return message.direction ? message.direction === 'incoming' : message.senderType === 'customer';
  });
  const incomingAt = incoming ? messageTime(incoming) : null;
  if (!incomingAt) return 'No reply yet';
  const reply = messages.find((message) => {
    if (message.isInternalNote) return false;
    const outgoing = message.direction ? message.direction === 'outgoing' : message.senderType === 'agent';
    const sentAt = messageTime(message);
    return outgoing && sentAt && sentAt.getTime() >= incomingAt.getTime();
  });
  if (!reply) return 'No reply yet';
  const minutes = Math.max(0, Math.round((messageTime(reply)!.getTime() - incomingAt.getTime()) / 60000));
  if (minutes < 60) return `Replied in ${minutes} minute${minutes === 1 ? '' : 's'}`;
  const hours = Math.max(1, Math.round(minutes / 60));
  return `Replied in ${hours} hour${hours === 1 ? '' : 's'}`;
}

export interface ConversationThreadProps {
  conversation: InboxConversation;
  onOpenCustomerDetails?: () => void;
}

export function ConversationThread({
  conversation,
  onOpenCustomerDetails,
}: ConversationThreadProps) {
  const { t } = useI18n();
  const { data: messages = EMPTY_LIST, isLoading } = useConversationMessages(conversation.id);
  const sendMessageMutation = useSendMessage();

  const user = useAuthStore((state) => state.user);
  const workspaceId = useTenantStore((state) => state.activeWorkspace?._id || '');
  const { data: members = EMPTY_LIST } = useWorkspaceMembers(workspaceId);
  const replyUnavailable = conversation.provider === 'pinterest';
  const canHideComment =
    (conversation.provider === 'facebook' || conversation.provider === 'instagram') &&
    Boolean(conversation.providerConversationId?.startsWith('comment:'));
  const [text, setText] = React.useState('');
  const [isInternalNote, setIsInternalNote] = React.useState(false);
  const [note, setNote] = React.useState('');
  const [dueAt, setDueAt] = React.useState('');
  const [snoozeNote, setSnoozeNote] = React.useState<string | null>(null);
  const [replyWarning, setReplyWarning] = React.useState<string | null>(null);
  const [savedReplies, setSavedReplies] = React.useState<SavedReply[]>([]);
  const [showSavedForm, setShowSavedForm] = React.useState(false);
  const [shortcut, setShortcut] = React.useState('/');
  const [savedTitle, setSavedTitle] = React.useState('');
  const [savedBody, setSavedBody] = React.useState('');
  const [savedError, setSavedError] = React.useState<string | null>(null);
  const [assigneeId, setAssigneeId] = React.useState(conversation.assignedToUserId || '');
  const [commentHidden, setCommentHidden] = React.useState(Boolean(conversation.commentHidden));
  const [hideError, setHideError] = React.useState<string | null>(null);
  const [draftError, setDraftError] = React.useState<string | null>(null);
  const [drafting, setDrafting] = React.useState(false);
  const [suggestions, setSuggestions] = React.useState<Array<{ tone: string; text: string }>>([]);
  // Suggestions belong to one conversation; never carry them into another thread.
  React.useEffect(() => setSuggestions([]), [conversation.id]);
  const messagesEndRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  React.useEffect(() => {
    setAssigneeId(conversation.assignedToUserId || '');
    setCommentHidden(Boolean(conversation.commentHidden));
    setHideError(null);
  }, [conversation.id, conversation.assignedToUserId, conversation.commentHidden]);

  React.useEffect(() => {
    inboxApi.getSavedReplies().then(setSavedReplies).catch(() => setSavedReplies([]));
  }, [conversation.id]);

  React.useEffect(() => {
    if (!user?._id) return;
    const name = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email;
    inboxApi
      .updateConversation(conversation.id, { presence: { userId: user._id, name } })
      .then((result) => {
        setNote(result.internalNotes || '');
        setDueAt(result.dueAt ? result.dueAt.slice(0, 16) : '');
        setReplyWarning(result.replyWarning || null);
      })
      .catch(() => undefined);
  }, [conversation.id, user?._id, user?.firstName, user?.lastName, user?.email]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;

    const content = text.trim();
    setText('');
    try {
      await sendMessageMutation.mutateAsync({
        conversationId: conversation.id,
        content,
        isInternalNote: isInternalNote || replyUnavailable,
      });
    } catch (err: any) {
      notify.error(err.message || 'Failed to send message');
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
            <span className="text-[11px] text-slate-500">{replyTimeLabel(messages)}</span>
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
              <T k="ui.componentsConversationThread.details" />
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

      <div className="space-y-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        {replyWarning ? (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            {replyWarning}
          </p>
        ) : null}
        <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          <T k="ui.componentsConversationThread.internalNote" />
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            onBlur={() => {
              inboxApi.updateConversation(conversation.id, { internalNotes: note }).catch(() => undefined);
            }}
            rows={2}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-sm font-normal normal-case tracking-normal text-slate-800 dark:border-slate-700 dark:text-slate-100"
          />
        </label>
        <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          <T k="ui.componentsConversationList.assignee" />
          <select
            value={assigneeId}
            onChange={(event) => {
              const next = event.target.value;
              setAssigneeId(next);
              inboxApi
                .updateConversation(conversation.id, { assignedToUserId: next || null })
                .catch(() => setAssigneeId(conversation.assignedToUserId || ''));
            }}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-sm font-normal normal-case tracking-normal text-slate-800 dark:border-slate-700 dark:text-slate-100"
          >
            <option value=""><T k="ui.componentsConversationThread.unassigned" /></option>
            {(members as Array<{ userId: string; firstName?: string; lastName?: string; email?: string }>).map((member) => (
              <option key={member.userId} value={member.userId}>
                {`${member.firstName || ''} ${member.lastName || ''}`.trim() || member.email || member.userId}
              </option>
            ))}
          </select>
        </label>
        {canHideComment ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={async () => {
              setHideError(null);
              const next = !commentHidden;
              try {
                const result = await inboxApi.setCommentHidden(conversation.id, next);
                setCommentHidden(result.hidden);
              } catch (err: any) {
                setHideError(err.message || 'The comment could not be hidden.');
              }
            }}
          >
            {commentHidden ? 'Unhide' : 'Hide'}
          </Button>
        ) : (
          <p className="text-xs text-slate-500">{conversation.provider} does not accept hiding a comment from a normal app.</p>
        )}
        {hideError ? <p className="text-xs text-rose-600">{hideError}</p> : null}
        <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          <T k="ui.componentsConversationThread.due" />
          <input
            type="datetime-local"
            value={dueAt}
            onChange={(event) => setDueAt(event.target.value)}
            onBlur={() => {
              const value = dueAt ? new Date(dueAt).toISOString() : null;
              inboxApi.updateConversation(conversation.id, { dueAt: value }).catch(() => undefined);
            }}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-sm font-normal normal-case tracking-normal text-slate-800 dark:border-slate-700 dark:text-slate-100"
          />
        </label>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={async () => {
            if (!dueAt) {
              setSnoozeNote('Choose a time to snooze.');
              return;
            }
            setSnoozeNote(null);
            try {
              await inboxApi.updateConversation(conversation.id, {
                status: 'pending',
                dueAt: new Date(dueAt).toISOString(),
              });
              setSnoozeNote('Snoozed until that time.');
            } catch (err: any) {
              setSnoozeNote(err.message || 'The thread could not be snoozed.');
            }
          }}
        >
          <T k="ui.componentsConversationList.snooze" />
        </Button>
        {snoozeNote ? <p className="text-xs text-slate-500">{snoozeNote}</p> : null}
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
                    <span>{fmt.time(msg.createdAt)}</span>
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
                  <span>{fmt.time(msg.createdAt)}</span>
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
        {replyUnavailable ? (
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-slate-950/40 dark:text-slate-300">
            {conversation.provider} does not accept a reply from a normal app. An internal note can still be saved.
          </p>
        ) : null}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={replyUnavailable}
              onClick={() => setIsInternalNote(false)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                !isInternalNote
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <T k="ui.componentsConversationThread.publicReply" />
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
              <T k="ui.componentsConversationThread.internalNote2" />
            </button>
          </div>
        </div>

        {savedReplies.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {savedReplies.map((reply) => (
              <button
                key={reply.id}
                type="button"
                onClick={() => setText(reply.content)}
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                {reply.shortcut}
              </button>
            ))}
          </div>
        ) : null}
        <button
          type="button"
          onClick={() => setShowSavedForm((current) => !current)}
          className="text-xs font-semibold text-slate-500"
        >
          {showSavedForm ? 'Close saved reply' : 'Save a reply'}
        </button>
        {showSavedForm ? (
          <div className="space-y-2 rounded-lg border border-slate-200 p-3 dark:border-slate-700">
            <input
              value={shortcut}
              onChange={(event) => setShortcut(event.target.value)}
              placeholder="/thanks"
              className="w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
            />
            <input
              value={savedTitle}
              onChange={(event) => setSavedTitle(event.target.value)}
              placeholder={t('ui.advocacy.title')}
              className="w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
            />
            <Textarea rows={2} value={savedBody} onChange={(event) => setSavedBody(event.target.value)} placeholder={t('ui.componentsActionSelector.replyText')} />
            {savedError ? <p className="text-xs text-rose-600">{savedError}</p> : null}
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={async () => {
                setSavedError(null);
                const nextShortcut = shortcut.startsWith('/') ? shortcut : `/${shortcut}`;
                try {
                  const created = await inboxApi.createSavedReply({
                    shortcut: nextShortcut,
                    title: savedTitle.trim(),
                    content: savedBody.trim(),
                  });
                  setSavedReplies((current) => [...current, created]);
                  setShortcut('/');
                  setSavedTitle('');
                  setSavedBody('');
                  setShowSavedForm(false);
                } catch (err: any) {
                  setSavedError(err.message || 'The reply could not be saved.');
                }
              }}
            >
              <T k="ui.componentsConversationThread.saveReply" />
            </Button>
          </div>
        ) : null}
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

        {draftError ? <p className="text-xs text-rose-600">{draftError}</p> : null}
        {suggestions.length > 0 && !isInternalNote ? (
          <div className="space-y-1.5" aria-label={t('ui.componentsConversationThread.suggestedReplies')}>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink/50"><T k="ui.componentsConversationThread.suggestedRepliesPickOneTo" /></p>
            {suggestions.map((suggestion) => (
              <button
                key={suggestion.tone}
                type="button"
                onClick={() => {
                  setText(suggestion.text);
                  setSuggestions([]);
                }}
                className="block w-full rounded-xl border border-line bg-canvas px-3 py-2 text-left text-xs text-ink hover:border-indigo-400"
              >
                <span className="mr-2 rounded-full bg-indigo-500/10 px-1.5 py-0.5 text-[10px] font-bold capitalize text-indigo-600 dark:text-indigo-300">
                  {suggestion.tone}
                </span>
                {suggestion.text}
              </button>
            ))}
          </div>
        ) : null}
        <div className="flex justify-end gap-2">
          {!isInternalNote ? (
            <Button
              variant="outline"
              size="sm"
              type="button"
              isLoading={drafting}
              className="text-xs"
              onClick={async () => {
                setDraftError(null);
                setDrafting(true);
                try {
                  const result = await inboxApi.suggestReplies(conversation.id);
                  if (!result.suggestions?.length) setDraftError('No suggestions this time. Try again or write your own.');
                  setSuggestions(result.suggestions || []);
                } catch (err: any) {
                  setDraftError(err.message || "Suggestions couldn't be generated.");
                } finally {
                  setDrafting(false);
                }
              }}
            >
              {suggestions.length ? 'New suggestions' : 'Suggest replies'}
            </Button>
          ) : null}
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
