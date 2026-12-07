import { useNavigate } from "react-router";
import {
  Award,
  Bell,
  BellOff,
  CalendarClock,
  CalendarX2,
  CheckCheck,
  MessageCircle,
  PencilLine,
  Star,
  UserMinus,
  UserPlus,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { UserAvatar } from "@/components/common/UserAvatar";
import { PageHeader } from "@/components/common/PageHeader";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useMarkAllRead, useMarkRead, useNotifications } from "./useNotifications";

// One icon + colour per backend NOTIFICATION_TYPES value.
const TYPE_STYLES = {
  mission_joined: { icon: UserPlus, className: "bg-primary-soft text-primary" },
  mission_left: { icon: UserMinus, className: "bg-muted text-muted-foreground" },
  mission_updated: { icon: PencilLine, className: "bg-cat-event-soft text-cat-event" },
  mission_cancelled: { icon: CalendarX2, className: "bg-destructive/10 text-destructive" },
  mission_reminder: { icon: CalendarClock, className: "bg-cat-study-soft text-cat-study" },
  new_message: { icon: MessageCircle, className: "bg-primary-soft text-primary" },
  rating_received: { icon: Star, className: "bg-warning/10 text-warning" },
  badge_earned: { icon: Award, className: "bg-cat-volunteer-soft text-cat-volunteer" },
  study_match: { icon: Users, className: "bg-cat-study-soft text-cat-study" },
};

function NotificationIcon({ notification }) {
  const style = TYPE_STYLES[notification.type] ?? { icon: Bell, className: "bg-muted text-muted-foreground" };
  const Icon = style.icon;
  if (notification.actor) {
    return (
      <div className="relative shrink-0">
        <UserAvatar user={notification.actor} className="size-12" />
        <span className={cn("absolute -right-1 -bottom-1 flex size-6 items-center justify-center rounded-full ring-2 ring-background", style.className)}>
          <Icon className="size-3.5" />
        </span>
      </div>
    );
  }
  return (
    <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-full", style.className)}>
      <Icon className="size-5" />
    </span>
  );
}

function NotificationRow({ notification, onOpen }) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(notification)}
        className={cn(
          "flex w-full items-start gap-4 rounded-2xl px-3 py-3.5 text-left transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none",
          !notification.read && "bg-primary-soft/50"
        )}
      >
        <NotificationIcon notification={notification} />
        <div className="min-w-0 flex-1">
          <p className={cn("text-[15px] leading-snug", notification.read ? "font-medium" : "font-bold")}>{notification.title}</p>
          {notification.body && <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{notification.body}</p>}
          <p className="mt-1 text-xs font-medium text-muted-foreground">{timeAgo(notification.createdAt)}</p>
        </div>
        {!notification.read && <span className="mt-2 size-2.5 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
      </button>
    </li>
  );
}

function ListSkeleton() {
  return (
    <ul className="space-y-2 px-3" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <li key={i} className="flex gap-4 py-3">
          <Skeleton className="size-12 rounded-full" />
          <div className="flex-1 space-y-2 pt-1">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3.5 w-1/2" />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function NotificationsPage() {
  const navigate = useNavigate();
  const { data, isPending, isError, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useNotifications();
  const markRead = useMarkRead();
  const markAllRead = useMarkAllRead();

  const items = data?.pages.flatMap((p) => p.items) ?? [];
  const unreadCount = data?.pages[0]?.unreadCount ?? 0;
  const fresh = items.filter((n) => !n.read);
  const earlier = items.filter((n) => n.read);

  const open = (n) => {
    if (!n.read) markRead.mutate(n.id);
    if (n.link) navigate(n.link);
  };

  return (
    <div className="mx-auto max-w-2xl px-4 pt-6 pb-10 sm:px-6 lg:pt-10">
      <PageHeader
        title="Notifications"
        subtitle={unreadCount ? `${unreadCount} unread` : "You're all caught up"}
        action={
          unreadCount > 0 && (
            <Button variant="ghost" size="sm" onClick={() => markAllRead.mutate()} disabled={markAllRead.isPending}>
              <CheckCheck /> Mark all read
            </Button>
          )
        }
      />

      <div className="mt-4">
        {isPending ? (
          <ListSkeleton />
        ) : isError ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={BellOff}
            title="No notifications yet"
            description="When someone joins your mission, sends a message or rates you, it'll show up here."
          />
        ) : (
          <>
            {fresh.length > 0 && (
              <section>
                <h2 className="px-3 pb-1 text-sm font-bold text-muted-foreground">New</h2>
                <ul className="space-y-1">
                  {fresh.map((n) => (
                    <NotificationRow key={n.id} notification={n} onOpen={open} />
                  ))}
                </ul>
              </section>
            )}
            {earlier.length > 0 && (
              <section className={cn(fresh.length > 0 && "mt-6")}>
                <h2 className="px-3 pb-1 text-sm font-bold text-muted-foreground">Earlier</h2>
                <ul className="space-y-1">
                  {earlier.map((n) => (
                    <NotificationRow key={n.id} notification={n} onOpen={open} />
                  ))}
                </ul>
              </section>
            )}
            {hasNextPage && (
              <div className="mt-6 flex justify-center">
                <Button variant="outline" onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
                  {isFetchingNextPage ? "Loading…" : "Load older"}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
