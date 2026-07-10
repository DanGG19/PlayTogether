'use client';

import {
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
} from 'react';
import { AnimatePresence, motion } from 'framer-motion';

import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import type { RoomChatMessage } from '@/types/room';

interface ChatPanelProps {
  messages: RoomChatMessage[];
  currentUserId: string | null | undefined;
  onSend: (message: string) => void;
}

export function ChatPanel({
  messages,
  currentUserId,
  onSend,
}: Readonly<ChatPanelProps>) {
  const [chatMessage, setChatMessage] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    listRef.current?.scrollTo({
      top: listRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages.length]);

  function handleSendChatMessage(): void {
    const message = chatMessage.trim();

    if (!message) {
      return;
    }

    onSend(message);
    setChatMessage('');
  }

  function handleChatKeyDown(
    event: KeyboardEvent<HTMLTextAreaElement>,
  ): void {
    if (event.key !== 'Enter' || event.shiftKey) {
      return;
    }

    event.preventDefault();
    handleSendChatMessage();
  }

  return (
    <div className="rounded-xl border border-white/8 bg-white/[0.03] p-4">
      <p className="text-sm font-medium text-[var(--text-secondary)]">
        Chat
      </p>

      <div
        ref={listRef}
        className="scroll-thin mt-3 max-h-64 space-y-2 overflow-y-auto pr-1"
      >
        {messages.length === 0 ? (
          <EmptyState title="Aun no hay mensajes en esta sala" />
        ) : (
          <AnimatePresence initial={false}>
            {messages.map((message) => {
              const isOwn = message.userId === currentUserId;

              return (
                <motion.article
                  key={message.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18 }}
                  className={`flex ${
                    isOwn ? 'justify-end' : 'justify-start'
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3 py-2 ${
                      isOwn
                        ? 'rounded-br-sm bg-[var(--accent-emerald)]/15 border border-[var(--accent-emerald)]/25'
                        : 'rounded-bl-sm border border-white/8 bg-black/15'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 text-[11px] text-[var(--text-muted)]">
                      <span
                        className={`font-medium ${
                          isOwn
                            ? 'text-[var(--accent-emerald)]'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {isOwn ? 'Tu' : message.displayName}
                      </span>
                      <time dateTime={message.sentAt}>
                        {new Date(
                          message.sentAt,
                        ).toLocaleTimeString('es', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </time>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm text-[var(--text-primary)]">
                      {message.message}
                    </p>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        )}
      </div>

      <div className="mt-3">
        <textarea
          value={chatMessage}
          onChange={(event) =>
            setChatMessage(event.target.value.slice(0, 500))
          }
          onKeyDown={handleChatKeyDown}
          maxLength={500}
          placeholder="Escribe un mensaje"
          className="min-h-20 w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm outline-none transition focus:border-[var(--accent-emerald)]"
        />
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="text-xs text-[var(--text-muted)]">
            {chatMessage.length}/500
          </span>

          <IconButton
            variant="outline"
            onClick={handleSendChatMessage}
            disabled={chatMessage.trim().length === 0}
          >
            Enviar
          </IconButton>
        </div>
      </div>
    </div>
  );
}
