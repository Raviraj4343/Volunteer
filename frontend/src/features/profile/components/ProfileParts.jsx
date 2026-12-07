import { Link } from "react-router";
import { format } from "date-fns";
import { Award, CalendarCheck, Clock, Crown, Flag as FlagIcon, Lock, MessageSquareQuote, Sparkles, Star, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/common/UserAvatar";
import { CATEGORIES } from "@/config/categories";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useUserRatings } from "../hooks/useProfile";

// Mirrors backend BADGE_RULES (services/user.service.js). `progress` drives the locked state.
export const BADGES = [
  { key: "first_mission", label: "First mission", hint: "Check in to your first mission", icon: Sparkles, goal: 1, stat: "missionsCompleted" },
  { key: "host", label: "Organiser", hint: "Host a mission", icon: Crown, goal: 1, stat: "missionsHosted" },
  { key: "ten_hours", label: "10 hours", hint: "Contribute 10 hours", icon: Clock, goal: 10, stat: "hoursContributed" },
  { key: "ten_missions", label: "Regular", hint: "Complete 10 missions", icon: CalendarCheck, goal: 10, stat: "missionsCompleted" },
  { key: "fifty_hours", label: "50 hours", hint: "Contribute 50 hours", icon: Award, goal: 50, stat: "hoursContributed" },
];

export function ReliabilityBadge({ value = 5, count = 0, className }) {
  return (
    <span className={cn("inline-flex items-center gap-1 text-sm font-semibold", className)}>
      <Star className="size-4 fill-warning text-warning" />
      {Number(value).toFixed(1)}
      <span className="font-normal text-muted-foreground">
        reliability{count ? ` · ${count} rating${count > 1 ? "s" : ""}` : " · new member"}
      </span>
    </span>
  );
}

export function ProfileHeader({ user, joinedAt, ratingsCount, actions }) {
  return (
    <header className="flex flex-col gap-5 sm:flex-row sm:items-center">
      <UserAvatar user={user} className="size-24 text-2xl ring-4 ring-primary-soft" />
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{user.name}</h1>
        <p className="mt-1 text-[15px] text-muted-foreground">
          {[user.city, joinedAt && `Joined ${format(new Date(joinedAt), "MMM yyyy")}`].filter(Boolean).join(" · ")}
        </p>
        <ReliabilityBadge value={user.reliability} count={ratingsCount} className="mt-2" />
        {user.bio && <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-foreground/85">{user.bio}</p>}
      </div>
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </header>
  );
}

export function StatsGrid({ stats }) {
  const items = [
    { label: "Missions completed", value: stats?.missionsCompleted ?? 0, icon: CalendarCheck },
    { label: "Hours contributed", value: stats?.hoursContributed ?? 0, icon: Clock },
    { label: "Missions hosted", value: stats?.missionsHosted ?? 0, icon: Crown },
    { label: "Missions joined", value: stats?.missionsJoined ?? 0, icon: Users },
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {items.map(({ label, value, icon: Icon }) => (
        <div key={label} className="rounded-2xl border p-4">
          <Icon className="size-5 text-primary" />
          <dd className="mt-3 text-2xl font-extrabold tabular-nums">{Number.isInteger(value) ? value : value.toFixed(1)}</dd>
          <dt className="text-sm text-muted-foreground">{label}</dt>
        </div>
      ))}
    </dl>
  );
}

export function StatsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="h-28 rounded-2xl" />
      ))}
    </div>
  );
}

/** Horizontal bars: where my time went, by category. */
export function CategoryBreakdown({ byCategory = [] }) {
  if (!byCategory.length) {
    return <p className="text-[15px] text-muted-foreground">Check in to a mission and your impact by category will show up here.</p>;
  }
  const max = Math.max(...byCategory.map((c) => c.hours), 1);
  return (
    <ul className="space-y-4">
      {byCategory.map((c) => {
        const cat = CATEGORIES[c.category] ?? CATEGORIES.volunteer;
        const Icon = cat.icon;
        return (
          <li key={c.category} className="flex items-center gap-3">
            <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-xl", cat.className)}>
              <Icon className="size-4.5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="font-semibold">{cat.label}</span>
                <span className="text-muted-foreground tabular-nums">
                  {c.count} mission{c.count === 1 ? "" : "s"} · {c.hours} hr{c.hours === 1 ? "" : "s"}
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full" style={{ width: `${(c.hours / max) * 100}%`, background: cat.color }} />
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Earned badges in colour; on your own profile, locked ones show progress. */
export function BadgeShelf({ earned = [], stats, showLocked = false }) {
  const owned = new Map(earned.map((b) => [b.key, b]));
  const list = BADGES.filter((b) => showLocked || owned.has(b.key));
  if (!list.length) return <p className="text-[15px] text-muted-foreground">No badges yet.</p>;

  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {list.map((badge) => {
        const got = owned.get(badge.key);
        const Icon = got ? badge.icon : Lock;
        const progress = Math.min(1, (stats?.[badge.stat] ?? 0) / badge.goal);
        return (
          <li
            key={badge.key}
            className={cn("flex flex-col items-center rounded-2xl border p-4 text-center", got ? "bg-primary-soft/40" : "opacity-80")}
            title={got ? `Earned ${format(new Date(got.earnedAt), "d MMM yyyy")}` : badge.hint}
          >
            <span
              className={cn(
                "flex size-14 items-center justify-center rounded-full",
                got ? "bg-gradient-to-br from-primary to-cat-volunteer text-white shadow-card" : "bg-muted text-muted-foreground"
              )}
            >
              <Icon className="size-6" />
            </span>
            <p className="mt-2 text-sm font-bold">{badge.label}</p>
            {got ? (
              <p className="text-xs text-muted-foreground">{format(new Date(got.earnedAt), "d MMM yyyy")}</p>
            ) : (
              <>
                <p className="text-xs text-muted-foreground">{badge.hint}</p>
                <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-muted" aria-label={`${Math.round(progress * 100)}% done`}>
                  <div className="h-full rounded-full bg-primary" style={{ width: `${progress * 100}%` }} />
                </div>
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Anonymous ratings received (the backend never says who gave them). */
export function RatingsList({ userId }) {
  const { data, isPending, hasNextPage, fetchNextPage, isFetchingNextPage } = useUserRatings(userId);
  const items = (data?.pages.flatMap((p) => p.items) ?? []).filter((r) => r.comment || r.showedUp === false);

  if (isPending) return <Skeleton className="h-24 rounded-2xl" />;
  if (!items.length) {
    return (
      <p className="flex items-center gap-2 text-[15px] text-muted-foreground">
        <MessageSquareQuote className="size-5" /> No written feedback yet.
      </p>
    );
  }
  return (
    <div>
      <ul className="space-y-3">
        {items.map((r) => (
          <li key={r.id} className="rounded-2xl border p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-0.5" aria-label={`${r.score} out of 5`}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star key={n} className={cn("size-4", n <= r.score ? "fill-warning text-warning" : "text-border")} />
                ))}
              </span>
              <span className="text-xs text-muted-foreground">{timeAgo(r.createdAt)}</span>
            </div>
            {r.showedUp === false && (
              <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-semibold text-destructive">
                <FlagIcon className="size-3" /> Marked as a no-show
              </p>
            )}
            {r.comment && <p className="mt-2 text-[15px]">“{r.comment}”</p>}
            {r.mission && (
              <Link to={`/missions/${r.mission.id}`} className="mt-2 block text-sm font-medium text-muted-foreground hover:text-primary">
                {r.mission.title}
              </Link>
            )}
          </li>
        ))}
      </ul>
      {hasNextPage && (
        <Button variant="ghost" size="sm" className="mt-2" onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
          {isFetchingNextPage ? "Loading…" : "Show more"}
        </Button>
      )}
    </div>
  );
}

export function ProfileSection({ title, action, children, className }) {
  return (
    <section className={cn("mt-10", className)}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
