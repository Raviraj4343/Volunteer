import { Link, NavLink } from "react-router";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { CATEGORIES } from "@/config/categories";
import { formatMissionDate, formatPeople } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useMyMissions } from "@/features/missions/hooks/useMissions";

function ChatRow({ mission }) {
  const cat = CATEGORIES[mission.category] ?? CATEGORIES.volunteer;
  const Icon = cat.icon;
  const cancelled = mission.status === "cancelled";

  return (
    <li>
      <NavLink
        to={`/chats/${mission.id}`}
        className={({ isActive }) =>
          cn(
            "flex items-center gap-3 rounded-2xl px-3 py-3 transition-colors",
            isActive ? "bg-primary-soft" : "hover:bg-muted"
          )
        }
      >
        <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-2xl", cat.className)}>
          <Icon className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <p className={cn("truncate font-semibold", cancelled && "text-muted-foreground line-through")}>{mission.title}</p>
          <p className="truncate text-sm text-muted-foreground">
            {cancelled ? "Cancelled" : formatMissionDate(mission.startsAt)} · {formatPeople(mission.membersCount)}
          </p>
        </div>
        {mission.isHost && (
          <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">Host</span>
        )}
      </NavLink>
    </li>
  );
}

function Group({ title, query }) {
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  if (!items.length) return null;
  return (
    <section className="mt-4">
      <h2 className="px-3 pb-1 text-sm font-bold text-muted-foreground">{title}</h2>
      <ul className="space-y-0.5">
        {items.map((m) => (
          <ChatRow key={m.id} mission={m} />
        ))}
      </ul>
      {query.hasNextPage && (
        <Button variant="ghost" size="sm" className="mt-1 ml-2" onClick={() => query.fetchNextPage()} disabled={query.isFetchingNextPage}>
          {query.isFetchingNextPage ? "Loading…" : "Show more"}
        </Button>
      )}
    </section>
  );
}

/** Every mission I'm part of has a group chat. Upcoming first, then past. */
export function ChatList() {
  const upcoming = useMyMissions("upcoming");
  const past = useMyMissions("past");

  if (upcoming.isPending) {
    return (
      <ul className="mt-4 space-y-2 px-3" aria-hidden>
        {Array.from({ length: 5 }, (_, i) => (
          <li key={i} className="flex items-center gap-3 py-2">
            <Skeleton className="size-12 rounded-2xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3.5 w-1/2" />
            </div>
          </li>
        ))}
      </ul>
    );
  }

  if (upcoming.isError) return <ErrorState error={upcoming.error} onRetry={upcoming.refetch} />;

  const total = (upcoming.data?.pages[0]?.meta?.total ?? 0) + (past.data?.pages[0]?.meta?.total ?? 0);
  if (total === 0 && !past.isPending) {
    return (
      <EmptyState
        icon={MessageCircle}
        title="No chats yet"
        description="Every mission has a group chat. Join one and you can talk to the crew here."
        action={
          <Button asChild>
            <Link to="/home">Find a mission</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div>
      <Group title="Upcoming" query={upcoming} />
      <Group title="Past" query={past} />
    </div>
  );
}
