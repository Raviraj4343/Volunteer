import { useState } from "react";
import { Link } from "react-router";
import { BookOpen, CalendarPlus, GraduationCap, MapPin, Monitor, Pencil, SearchX, Sparkles, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { PageHeader } from "@/components/common/PageHeader";
import { UserAvatar } from "@/components/common/UserAvatar";
import { DISTANCE_OPTIONS } from "@/config/site";
import { cn } from "@/lib/utils";
import { useMe } from "@/features/profile/hooks/useProfile";
import { OptionChips } from "@/features/create/FormBits";
import { DAYS, MODES, SLOTS, StudyProfileForm } from "./StudyProfileForm";
import { useStudyMatches, useStudyProfile } from "./useStudy";

function ScoreRing({ score }) {
  const r = 20;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-14 shrink-0" aria-label={`${score}% match`}>
      <svg viewBox="0 0 48 48" className="size-full -rotate-90">
        <circle cx="24" cy="24" r={r} fill="none" stroke="var(--muted)" strokeWidth="5" />
        <circle cx="24" cy="24" r={r} fill="none" stroke="var(--primary)" strokeWidth="5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-sm font-extrabold">{score}</span>
    </div>
  );
}

function availabilitySummary(availability = []) {
  if (!availability.length) return null;
  const slots = new Set(availability.flatMap((a) => a.slots));
  const days = availability.map((a) => DAYS.find((d) => d.id === a.day)?.label).filter(Boolean);
  const slotLabels = SLOTS.filter((s) => slots.has(s.id)).map((s) => s.label.toLowerCase());
  return `${days.length === 7 ? "Every day" : days.join(", ")} · ${slotLabels.join(", ")}`;
}

function MatchCard({ match }) {
  const { user, profile, score, reasons, distanceKm } = match;
  const mode = MODES.find((m) => m.value === profile.mode)?.label;
  const when = availabilitySummary(profile.availability);

  return (
    <li className="flex flex-col rounded-3xl border p-5 shadow-card">
      <div className="flex items-start gap-3">
        <UserAvatar user={user} className="size-14" />
        <div className="min-w-0 flex-1">
          <Link to={`/users/${user.id}`} className="block truncate text-lg font-bold hover:underline">
            {user.name}
          </Link>
          <p className="truncate text-sm text-muted-foreground">
            {[profile.exam, profile.level].filter(Boolean).join(" · ")}
          </p>
        </div>
        <ScoreRing score={score} />
      </div>

      {reasons.length > 0 && (
        <ul className="mt-4 space-y-1.5">
          {reasons.slice(0, 3).map((reason) => (
            <li key={reason} className="flex items-start gap-2 text-sm">
              <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" /> {reason}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 flex flex-wrap gap-1.5">
        {profile.subjects.slice(0, 4).map((s) => (
          <span key={s} className="rounded-full bg-cat-study-soft px-2.5 py-1 text-xs font-semibold text-cat-study">
            {s}
          </span>
        ))}
      </div>

      {profile.bio && <p className="mt-3 line-clamp-2 text-sm text-foreground/80">“{profile.bio}”</p>}

      <div className="mt-auto space-y-1 pt-4 text-xs text-muted-foreground">
        <p className="flex items-center gap-1.5">
          {profile.mode === "online" ? <Monitor className="size-3.5" /> : <MapPin className="size-3.5" />}
          {mode}
          {distanceKm != null && ` · ${distanceKm} km away`}
        </p>
        {when && <p className="truncate">{when}</p>}
      </div>

      <Button asChild variant="outline" className="mt-4 w-full">
        <Link to={`/users/${user.id}`}>View profile</Link>
      </Button>
    </li>
  );
}

function MatchesSkeleton() {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <li key={i} className="space-y-3 rounded-3xl border p-5">
          <div className="flex items-center gap-3">
            <Skeleton className="size-14 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-3.5 w-1/2" />
            </div>
          </div>
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-4 w-3/5" />
        </li>
      ))}
    </ul>
  );
}

function Matches({ profile }) {
  const [subject, setSubject] = useState("");
  const [distance, setDistance] = useState("10");
  const filters = { subject: subject || undefined, distance };
  const { data, isPending, isError, error, refetch, isFetching, hasNextPage, fetchNextPage, isFetchingNextPage } = useStudyMatches(filters);
  const items = data?.pages.flatMap((p) => p.items) ?? [];
  const total = data?.pages[0]?.meta?.total ?? items.length;

  const subjectOptions = [{ value: "", label: "All my subjects" }, ...profile.subjects.map((s) => ({ value: s, label: s }))];

  return (
    <div>
      <div className="flex flex-col gap-3">
        {profile.subjects.length > 1 && <OptionChips name="Subject" options={subjectOptions} value={subject} onChange={setSubject} />}
        {profile.mode === "in_person" && (
          <OptionChips name="Distance" options={DISTANCE_OPTIONS} value={distance} onChange={setDistance} />
        )}
      </div>

      <p className="mt-5 mb-3 text-sm text-muted-foreground" aria-live="polite">
        {isPending ? "Finding people…" : `${total} ${total === 1 ? "match" : "matches"}, best first`}
      </p>

      {isPending ? (
        <MatchesSkeleton />
      ) : isError ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No matches yet"
          description="Try adding more subjects, switching to “Online or in person”, or widening the distance. New people join every day."
          action={
            <Button asChild variant="outline">
              <Link to="/create">
                <CalendarPlus /> Host a study session instead
              </Link>
            </Button>
          }
        />
      ) : (
        <>
          <ul className={cn("grid gap-4 transition-opacity sm:grid-cols-2 xl:grid-cols-3", isFetching && !isFetchingNextPage && "opacity-60")}>
            {items.map((m) => (
              <MatchCard key={m.user.id} match={m} />
            ))}
          </ul>
          {hasNextPage && (
            <div className="mt-6 flex justify-center">
              <Button variant="outline" onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
                {isFetchingNextPage ? "Loading…" : "Show more"}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Intro() {
  const points = [
    { icon: BookOpen, text: "Matched by subject, exam and level" },
    { icon: Users, text: "Overlapping free time ranks higher" },
    { icon: MapPin, text: "Online, or nearby for in-person sessions" },
  ];
  return (
    <div className="mb-8 rounded-3xl bg-cat-study-soft p-6">
      <GraduationCap className="size-8 text-cat-study" />
      <h2 className="mt-3 text-xl font-bold">Find people preparing for the same thing</h2>
      <ul className="mt-4 space-y-2">
        {points.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-center gap-2 text-[15px]">
            <Icon className="size-4 text-cat-study" /> {text}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function StudyPage() {
  const { data: profile, isPending, isError, error, refetch } = useStudyProfile();
  const { data: me } = useMe();
  const [editing, setEditing] = useState(false);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-6 pb-16 sm:px-6 lg:px-10 lg:pt-10">
      <PageHeader
        title="Study mates"
        subtitle={profile && !editing ? "People who fit your study plans" : "Tell us what you're preparing for"}
        action={
          profile &&
          !editing && (
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil /> Edit study profile
            </Button>
          )
        }
      />

      <div className="mt-6">
        {isPending ? (
          <MatchesSkeleton />
        ) : isError ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : !profile || editing ? (
          <div className="max-w-2xl">
            {!profile && <Intro />}
            <StudyProfileForm
              key={profile?.updatedAt ?? "new"}
              initial={profile}
              homeLocation={me?.homeLocation}
              onSaved={() => setEditing(false)}
              onCancel={profile ? () => setEditing(false) : undefined}
            />
          </div>
        ) : (
          <>
            {profile.isActive === false && (
              <p className="mb-4 rounded-2xl bg-warning/10 px-4 py-3 text-sm font-medium text-warning">
                Your study profile is paused, so others can't find you. Edit it to switch it back on.
              </p>
            )}
            <Matches profile={profile} />
          </>
        )}
      </div>
    </div>
  );
}
