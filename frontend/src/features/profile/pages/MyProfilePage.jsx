import { useState } from "react";
import { Link } from "react-router";
import { useClerk } from "@clerk/react";
import { CalendarPlus, ChevronRight, LogOut, Pencil, Settings, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/common/ErrorState";
import { ThemeSegmented } from "@/components/common/ThemeToggle";
import { CATEGORIES } from "@/config/categories";
import { formatMissionDate } from "@/lib/format";
import { userProfileProps } from "@/features/auth/clerkAppearance";
import { cn } from "@/lib/utils";
import { useMyMissions } from "@/features/missions/hooks/useMissions";
import { hasRated, missionPhase } from "@/features/missions/components/MissionActions";
import { useMe, useMyStats } from "../hooks/useProfile";
import { EditProfileDialog } from "../components/EditProfileDialog";
import {
  BadgeShelf,
  CategoryBreakdown,
  ProfileHeader,
  ProfileSection,
  RatingsList,
  StatsGrid,
  StatsSkeleton,
} from "../components/ProfileParts";

function MissionRow({ mission }) {
  const cat = CATEGORIES[mission.category] ?? CATEGORIES.volunteer;
  const Icon = cat.icon;
  const phase = missionPhase(mission);
  const needsRating = phase === "ended" && mission.isMember && !hasRated(mission.id);

  return (
    <li>
      <Link to={`/missions/${mission.id}`} className="flex items-center gap-3 rounded-2xl border p-3 transition-colors hover:bg-muted">
        <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-2xl", cat.className)}>
          <Icon className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <p className={cn("truncate font-semibold", phase === "cancelled" && "text-muted-foreground line-through")}>{mission.title}</p>
          <p className="truncate text-sm text-muted-foreground">
            {formatMissionDate(mission.startsAt)} · {mission.location.area || mission.location.city}
          </p>
        </div>
        {mission.isHost && <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">Host</span>}
        {phase === "cancelled" && <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] font-semibold text-destructive">Cancelled</span>}
        {needsRating && (
          <span className="inline-flex items-center gap-1 rounded-full bg-warning/10 px-2 py-0.5 text-[11px] font-semibold text-warning">
            <Star className="size-3" /> Rate
          </span>
        )}
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
}

function MyMissions() {
  const [scope, setScope] = useState("upcoming");
  const query = useMyMissions(scope);
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <ProfileSection
      title="My missions"
      action={
        <div role="tablist" aria-label="Missions" className="inline-flex rounded-full bg-muted p-1">
          {["upcoming", "past"].map((s) => (
            <button
              key={s}
              role="tab"
              type="button"
              aria-selected={scope === s}
              onClick={() => setScope(s)}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-sm font-semibold capitalize transition-colors",
                scope === s ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {s}
            </button>
          ))}
        </div>
      }
    >
      {query.isPending ? (
        <div className="space-y-2" aria-hidden>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[74px] rounded-2xl" />
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={query.refetch} className="py-6" />
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-6 text-center">
          <p className="font-semibold">{scope === "upcoming" ? "Nothing planned yet" : "No past missions yet"}</p>
          <p className="mt-1 text-sm text-muted-foreground">Join something nearby, or start your own.</p>
          <div className="mt-4 flex justify-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to="/home">Explore</Link>
            </Button>
            <Button asChild size="sm">
              <Link to="/create">
                <CalendarPlus /> Create
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <>
          <ul className="space-y-2">
            {items.map((m) => (
              <MissionRow key={m.id} mission={m} />
            ))}
          </ul>
          {query.hasNextPage && (
            <Button variant="ghost" size="sm" className="mt-2" onClick={() => query.fetchNextPage()} disabled={query.isFetchingNextPage}>
              {query.isFetchingNextPage ? "Loading…" : "Show more"}
            </Button>
          )}
        </>
      )}
    </ProfileSection>
  );
}

export function MyProfilePage() {
  const { data: me, isPending, isError, error, refetch } = useMe();
  const stats = useMyStats();
  const { openUserProfile, signOut } = useClerk();
  const [editOpen, setEditOpen] = useState(false);

  if (isPending) {
    return (
      <div className="mx-auto max-w-4xl px-4 pt-10 sm:px-6" aria-hidden>
        <div className="flex items-center gap-5">
          <Skeleton className="size-24 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-7 w-48" />
            <Skeleton className="h-4 w-32" />
          </div>
        </div>
        <div className="mt-10">
          <StatsSkeleton />
        </div>
      </div>
    );
  }
  if (isError) return <ErrorState error={error} onRetry={refetch} />;

  const user = { ...me, reliability: stats.data?.reliability ?? me.reliability?.average ?? 5 };
  const ratingsCount = stats.data?.ratingsCount ?? me.reliability?.count ?? 0;

  return (
    <div className="mx-auto max-w-4xl px-4 pt-6 pb-16 sm:px-6 lg:pt-10">
      <ProfileHeader
        user={user}
        joinedAt={me.createdAt ?? me.joinedAt}
        ratingsCount={ratingsCount}
        actions={
          <>
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              <Pencil /> Edit profile
            </Button>
            <Button variant="ghost" size="icon" onClick={() => openUserProfile(userProfileProps)} aria-label="Account settings">
              <Settings className="size-5" />
            </Button>
          </>
        }
      />
      {!me.bio && (
        <button
          type="button"
          onClick={() => setEditOpen(true)}
          className="mt-4 w-full rounded-2xl border border-dashed p-4 text-left text-sm text-muted-foreground hover:border-primary hover:text-primary"
        >
          + Add a short bio so people know who they're meeting
        </button>
      )}

      <ProfileSection title="Your impact">{stats.isPending ? <StatsSkeleton /> : <StatsGrid stats={stats.data} />}</ProfileSection>

      <ProfileSection title="Where your hours went">
        {stats.isPending ? <Skeleton className="h-24 rounded-2xl" /> : <CategoryBreakdown byCategory={stats.data?.byCategory} />}
      </ProfileSection>

      <ProfileSection title="Badges">
        <BadgeShelf earned={stats.data?.badges ?? me.badges} stats={stats.data ?? me.stats} showLocked />
      </ProfileSection>

      <MyMissions />

      <ProfileSection title="What people said">
        <RatingsList userId={me.id} />
      </ProfileSection>

      {/* On desktop the switch lives in the sidebar; on phones it lives here. */}
      <ProfileSection title="Appearance" className="lg:hidden">
        <ThemeSegmented className="max-w-sm" />
      </ProfileSection>

      <div className="mt-12 flex justify-center">
        <Button variant="ghost" className="text-muted-foreground" onClick={() => signOut({ redirectUrl: "/" })}>
          <LogOut /> Sign out
        </Button>
      </div>

      {editOpen && <EditProfileDialog open={editOpen} onOpenChange={setEditOpen} me={me} />}
    </div>
  );
}
