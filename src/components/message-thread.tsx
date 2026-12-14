import { useEffect, useRef } from "react";
import { CheckCheck, MessageCircle, Send } from "lucide-react";
import type { Doc } from "@/convex/_generated/dataModel.d.ts";

type Message = Doc<"messages">;

function formatMessageTime(timestamp: number) {
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(timestamp);
}

function formatMessageDate(timestamp: number) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(timestamp);
}

function isNewDay(previous: Message | undefined, current: Message) {
  if (!previous) return true;
  const previousDate = new Date(previous._creationTime);
  const currentDate = new Date(current._creationTime);
  return (
    previousDate.getFullYear() !== currentDate.getFullYear() ||
    previousDate.getMonth() !== currentDate.getMonth() ||
    previousDate.getDate() !== currentDate.getDate()
  );
}

interface MessageThreadProps {
  messages: Message[];
  draft: string;
  onDraftChange: (value: string) => void;
  onSend: (event: React.FormEvent) => void;
  sending: boolean;
  selfSender: "admin" | "client";
  headerName: string;
  headerSubtitle?: string;
  placeholder: string;
  emptyText: string;
}

export default function MessageThread({
  messages,
  draft,
  onDraftChange,
  onSend,
  sending,
  selfSender,
  headerName,
  headerSubtitle,
  placeholder,
  emptyText,
}: MessageThreadProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = scrollRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages]);

  return (
    <div className="flex flex-col min-h-[430px] h-[560px] overflow-hidden rounded-sm border border-border/70 bg-background/40">
      <div className="flex items-center gap-3 px-4 py-3 border-b border-border/60 bg-secondary/40">
        <div className="w-10 h-10 rounded-full bg-primary/15 border border-primary/30 flex items-center justify-center text-primary font-bold">
          {headerName.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0">
          <p className="font-semibold text-sm truncate">{headerName}</p>
          <p className="text-xs text-muted-foreground truncate">
            {headerSubtitle ?? "Conversation"}
          </p>
        </div>
        <span className="ml-auto flex items-center gap-1 text-[10px] uppercase tracking-wider text-accent">
          <span className="w-2 h-2 rounded-full bg-accent" />
          Active
        </span>
      </div>

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-4 py-5 space-y-3 bg-[radial-gradient(circle_at_top,_rgba(168,85,247,0.08),_transparent_45%)]"
      >
        {messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-center text-muted-foreground">
            <div>
              <MessageCircle className="w-10 h-10 mx-auto mb-3 opacity-60" />
              <p className="text-sm">{emptyText}</p>
            </div>
          </div>
        ) : (
          messages.map((message, index) => {
            const isSelf = message.sender === selfSender;
            const showDate = isNewDay(messages[index - 1], message);
            return (
              <div key={message._id}>
                {showDate && (
                  <div className="flex items-center gap-3 my-4">
                    <span className="h-px flex-1 bg-border/60" />
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      {formatMessageDate(message._creationTime)}
                    </span>
                    <span className="h-px flex-1 bg-border/60" />
                  </div>
                )}
                <div
                  className={`flex ${isSelf ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-2.5 shadow-sm ${
                      isSelf
                        ? "rounded-br-md bg-primary text-primary-foreground"
                        : "rounded-bl-md bg-secondary border border-border"
                    }`}
                  >
                    <p className="text-sm whitespace-pre-wrap break-words leading-relaxed">
                      {message.text}
                    </p>
                    <div
                      className={`mt-1 flex items-center gap-1 text-[10px] ${
                        isSelf
                          ? "justify-end text-primary-foreground/70"
                          : "justify-start text-muted-foreground"
                      }`}
                    >
                      {formatMessageTime(message._creationTime)}
                      {isSelf && <CheckCheck className="w-3 h-3" />}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <form
        onSubmit={onSend}
        className="flex items-end gap-2 p-3 border-t border-border/60 bg-secondary/30"
      >
        <textarea
          value={draft}
          onChange={(event) => onDraftChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          maxLength={2000}
          rows={1}
          placeholder={placeholder}
          className="flex-1 resize-none bg-background border border-border rounded-2xl px-4 py-2.5 text-sm outline-none focus:border-primary max-h-28"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          className="w-10 h-10 shrink-0 rounded-full bg-primary text-primary-foreground flex items-center justify-center disabled:opacity-50 hover:opacity-90 transition-opacity"
          aria-label="Send message"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
