import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { format, isSameDay, isToday, isYesterday } from "date-fns";
import { AlertCircle, ChevronLeft, Ellipsis, Flag, Info, Loader2, Lock, RotateCw, SendHorizontal, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { UserAvatar } from "@/components/common/UserAvatar";
import { ReportDialog } from "@/features/safety/ReportDialog";
import { CATEGORIES } from "@/config/categories";
import { formatMissionDate, formatPeople } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useMission } from "@/features/missions/hooks/useMissions";
import { useMe } from "@/features/profile/hooks/useProfile";
import { useChatMessages, useDeleteMessage, useSendMessage, useTyping } from "../hooks/useChat";

const MAX_LENGTH = 2000;

function dayLabel(iso) {
  const d = new Date(iso);
  if (isToday(d)) return "Today";
  if (isYesterday(d)) return "Yesterday";
  return format(d, "EEEE, d MMM");
}

function DaySeparator({ iso }) {
  return (
    <div className="my-4 flex justify-center">
      <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">{dayLabel(iso)}</span>
    </div>
  );
}

function SystemMessage({ message }) {
  return <p className="mx-auto my-2 max-w-sm text-center text-xs font-medium text-muted-foreground">{message.text}</p>;
}

function Bubble({ message, mine, showSender, isAdminViewer, onDelete, onReport, status, onRetry, onDiscard }) {
  const canDelete = mine || isAdminViewer; // matches backend: sender or admin
  const canReport = !mine && message.sender;
  return (
    <div className={cn("group flex items-end gap-2", mine ? "justify-end" : "justify-start", showSender ? "mt-3" : "mt-0.5")}>
      {!mine && (
        <div className="w-8 shrink-0">{showSender && <UserAvatar user={message.sender} className="size-8 text-[11px]" />}</div>
      )}

      {mine && status !== "failed" && (canDelete || canReport) && <MessageMenu canDelete={canDelete} canReport={false} onDelete={onDelete} />}

      <div className={cn("flex max-w-[78%] flex-col", mine ? "items-end" : "items-start")}>
        {showSender && !mine && <p className="mb-0.5 ml-3 text-xs font-semibold text-muted-foreground">{message.sender?.name}</p>}
        <div
          className={cn(
            "rounded-3xl px-4 py-2 text-[15px] leading-relaxed break-words whitespace-pre-wrap",
            mine ? "rounded-br-lg bg-primary text-primary-foreground" : "rounded-bl-lg bg-muted",
            status === "sending" && "opacity-70",
            status === "failed" && "bg-destructive/10 text-foreground ring-1 ring-destructive/40"
          )}
        >
          {message.text}
        </div>
        <p className="mx-2 mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
          {status === "sending" && (
            <>
              <Loader2 className="size-3 animate-spin" /> Sending…
            </>
          )}
          {status === "failed" && (
            <>
              <AlertCircle className="size-3 text-destructive" /> Not sent ·
              <button type="button" onClick={onRetry} className="inline-flex items-center gap-0.5 font-semibold text-primary hover:underline">
                <RotateCw className="size-3" /> Retry
              </button>
              ·
              <button type="button" onClick={onDiscard} className="inline-flex items-center gap-0.5 font-semibold hover:underline">
                <X className="size-3" /> Discard
              </button>
            </>
          )}
          {!status && format(new Date(message.createdAt), "h:mm a")}
        </p>
      </div>

      {!mine && (canDelete || canReport) && <MessageMenu canDelete={canDelete} canReport={canReport} onDelete={onDelete} onReport={onReport} />}
    </div>
  );
}

function MessageMenu({ canDelete, canReport, onDelete, onReport }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Message options"
          className="mb-5 opacity-40 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 data-[state=open]:opacity-100"
        >
          <Ellipsis className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="center">
        {canReport && (
          <DropdownMenuItem onSelect={onReport}>
            <Flag /> Report message
          </DropdownMenuItem>
        )}
        {canDelete && (
          <DropdownMenuItem variant="destructive" onSelect={onDelete}>
            <Trash2 /> Delete message
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function TypingIndicator({ names }) {
  if (!names.length) return null;
  const label =
    names.length === 1 ? `${names[0].split(" ")[0]} is typing` : names.length === 2 ? `${names.map((n) => n.split(" ")[0]).join(" and ")} are typing` : "Several people are typing";
  return (
    <div className="flex items-center gap-2 px-12 pt-2 text-xs font-medium text-muted-foreground" aria-live="polite">
      <span className="flex gap-0.5">
        {[0, 1, 2].map((i) => (
          <span key={i} className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60" style={{ animationDelay: `${i * 120}ms` }} />
        ))}
      </span>
      {label}…
    </div>
  );
}

function Composer({ onSend, onTyping, onStop, disabled, disabledReason }) {
  const [text, setText] = useState("");
  const ref = useRef(null);

  // Auto-grow up to ~5 lines.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [text]);

  const submit = (e) => {
    e?.preventDefault();
    const value = text.trim();
    if (!value || disabled) return;
    onSend(value);
    onStop();
    setText("");
    ref.current?.focus();
  };

  if (disabled) {
    return (
      <div className="flex items-center justify-center gap-2 border-t bg-muted/50 px-4 py-4 text-sm text-muted-foreground">
        <Lock className="size-4" /> {disabledReason}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="flex items-end gap-2 border-t bg-background px-3 py-3 sm:px-4">
      <label htmlFor="chat-input" className="sr-only">
        Message
      </label>
      <textarea
        id="chat-input"
        ref={ref}
        rows={1}
        value={text}
        maxLength={MAX_LENGTH}
        placeholder="Message the crew…"
        onChange={(e) => {
          setText(e.target.value);
          if (e.target.value) onTyping();
        }}
        onKeyDown={(e) => {
          // Enter sends, Shift+Enter adds a line (desktop). On phones the send button is used.
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
        }}
        className="max-h-36 min-h-11 flex-1 resize-none rounded-3xl border border-input bg-background px-4 py-2.5 text-[15px] leading-snug outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/20"
      />
      <Button type="submit" size="icon" className="size-11 shrink-0" disabled={!text.trim()} aria-label="Send message">
        <SendHorizontal className="size-5" />
      </Button>
    </form>
  );
}

function RoomSkeleton() {
  return (
    <div className="flex-1 space-y-4 p-4" aria-hidden>
      {[60, 40, 70, 30, 55].map((w, i) => (
        <div key={i} className={cn("flex", i % 2 ? "justify-end" : "justify-start")}>
          <Skeleton className="h-10 rounded-3xl" style={{ width: `${w}%` }} />
        </div>
      ))}
    </div>
  );
}

export function ChatRoom({ missionId }) {
  const { data: me } = useMe();
  const { data: mission, isError: missionError, error: missionErr } = useMission(missionId);
  const { messages, isPending, isError, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage, joinError } =
    useChatMessages(missionId);
  const { send, pending, retry, discard } = useSendMessage(missionId);
  const { typingNames, notifyTyping, stopTyping } = useTyping(missionId, me?.id);
  const deleteMessage = useDeleteMessage(missionId);
  const [reportId, setReportId] = useState(null);

  const scrollRef = useRef(null);
  const nearBottom = useRef(true);
  const prevHeight = useRef(null);

  // Keep the view pinned to the bottom when new messages arrive (if the user was already there),
  // and keep the position steady when older messages are loaded above.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (prevHeight.current != null) {
      el.scrollTop += el.scrollHeight - prevHeight.current;
      prevHeight.current = null;
    } else if (nearBottom.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length, pending.length, typingNames.length]);

  // New room → start at the bottom.
  useEffect(() => {
    nearBottom.current = true;
  }, [missionId]);

  const loadOlder = () => {
    prevHeight.current = scrollRef.current?.scrollHeight ?? null;
    fetchNextPage();
  };

  const onScroll = (e) => {
    const el = e.currentTarget;
    nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    if (el.scrollTop < 60 && hasNextPage && !isFetchingNextPage) loadOlder();
  };

  const cat = mission ? CATEGORIES[mission.category] ?? CATEGORIES.volunteer : null;
  const CatIcon = cat?.icon;
  const cancelled = mission?.status === "cancelled";
  const notMember = error?.status === 403 || (mission && !mission.isMember);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex items-center gap-2 border-b bg-background/95 px-2 py-2 backdrop-blur-md sm:px-4">
        <Button asChild variant="ghost" size="icon" className="lg:hidden" aria-label="Back to chats">
          <Link to="/chats">
            <ChevronLeft className="size-6" />
          </Link>
        </Button>
        {mission ? (
          <Link to={`/missions/${mission.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 hover:bg-muted">
            <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", cat.className)}>
              <CatIcon className="size-5" />
            </span>
            <span className="min-w-0">
              <span className="block truncate font-bold">{mission.title}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {cancelled ? "Cancelled" : formatMissionDate(mission.startsAt)} · {formatPeople(mission.membersCount)}
              </span>
            </span>
          </Link>
        ) : (
          <div className="flex flex-1 items-center gap-3 p-1">
            <Skeleton className="size-10 rounded-xl" />
            <Skeleton className="h-4 w-40" />
          </div>
        )}
        {mission && (
          <Button asChild variant="ghost" size="icon" aria-label="Mission details">
            <Link to={`/missions/${mission.id}`}>
              <Info className="size-5" />
            </Link>
          </Button>
        )}
      </header>

      {missionError && missionErr?.status === 404 ? (
        <ErrorState error={missionErr} title="This chat doesn't exist" className="flex-1" />
      ) : notMember ? (
        <EmptyState
          icon={Lock}
          title="Members only"
          description="Join this mission to read and send messages in its chat."
          className="flex-1"
          action={
            mission && (
              <Button asChild>
                <Link to={`/missions/${mission.id}`}>View mission</Link>
              </Button>
            )
          }
        />
      ) : isPending ? (
        <RoomSkeleton />
      ) : isError ? (
        <ErrorState error={error} onRetry={refetch} className="flex-1" />
      ) : (
        <div ref={scrollRef} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pt-2 pb-4 sm:px-5" aria-live="polite">
          {hasNextPage ? (
            <div className="flex justify-center py-2">
              <Button variant="ghost" size="sm" onClick={loadOlder} disabled={isFetchingNextPage}>
                {isFetchingNextPage ? "Loading…" : "Load earlier messages"}
              </Button>
            </div>
          ) : (
            <p className="mx-auto mt-4 mb-2 max-w-xs text-center text-xs text-muted-foreground">
              This is the start of the group chat. Be kind — and keep plans in public places.
            </p>
          )}

          {joinError && (
            <p className="my-2 rounded-xl bg-warning/10 px-3 py-2 text-center text-xs font-medium text-warning">
              Live updates are paused ({joinError.message}). Messages will appear when you reopen the chat.
            </p>
          )}

          {messages.map((m, i) => {
            const prev = messages[i - 1];
            const newDay = !prev || !isSameDay(new Date(prev.createdAt), new Date(m.createdAt));
            const showSender =
              newDay || !prev || prev.type === "system" || prev.sender?.id !== m.sender?.id ||
              new Date(m.createdAt) - new Date(prev.createdAt) > 5 * 60_000;
            return (
              <Fragment key={m.id}>
                {newDay && <DaySeparator iso={m.createdAt} />}
                {m.type === "system" ? (
                  <SystemMessage message={m} />
                ) : (
                  <Bubble
                    message={m}
                    mine={m.sender?.id === me?.id}
                    showSender={showSender}
                    isAdminViewer={me?.role === "admin"}
                    onDelete={() => deleteMessage.mutate(m.id)}
                    onReport={() => setReportId(m.id)}
                  />
                )}
              </Fragment>
            );
          })}

          {pending.map((p) => (
            <Bubble
              key={p.clientId}
              message={{ text: p.text, createdAt: p.createdAt, sender: me }}
              mine
              showSender={false}
              status={p.status}
              onRetry={() => retry(p)}
              onDiscard={() => discard(p.clientId)}
            />
          ))}

          <TypingIndicator names={typingNames} />
        </div>
      )}

      <Composer
        onSend={(text) => {
          nearBottom.current = true;
          send(text);
        }}
        onTyping={notifyTyping}
        onStop={stopTyping}
        disabled={!mission || notMember || cancelled || isPending || isError}
        disabledReason={cancelled ? "This mission was cancelled. The chat is read-only." : notMember ? "Only members can send messages." : "Loading…"}
      />

      <ReportDialog open={Boolean(reportId)} onOpenChange={(o) => !o && setReportId(null)} targetType="message" targetId={reportId} />
    </div>
  );
}
