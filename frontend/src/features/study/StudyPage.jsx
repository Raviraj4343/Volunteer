import { useState } from "react";
import { Link } from "react-router";
import {
  BookOpen,
  CalendarClock,
  CalendarPlus,
  Check,
  EyeOff,
  GraduationCap,
  MapPin,
  Monitor,
  Pencil,
  SearchX,
  Users,
} from "lucide-react";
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

/* ───────────────────────────── helpers ───────────────────────────── */

function availabilitySummary(availability = []) {
  if (!availability.length) return null;
  const slots = new Set(availability.flatMap((a) => a.slots));
  const days = availability.map((a) => DAYS.find((d) => d.id === a.day)?.label).filter(Boolean);
  const slotLabels = SLOTS.filter((s) => slots.has(s.id)).map((s) => s.label.toLowerCase());
  return `${days.length === 7 ? "Every day" : days.join(", ")} · ${slotLabels.join(", ")}`;
}

function matchTier(score) {
  if (score >= 60) return { label: "Great match", className: "text-primary", bar: "bg-primary" };
  if (score >= 30) return { label: "Good match", className: "text-primary", bar: "bg-primary/70" };
  return { label: "Possible match", className: "text-muted-foreground", bar: "bg-muted-foreground/50" };
}

/* ───────────────────────────── matches ───────────────────────────── */

function MatchScore({ score }) {
  const tier = matchTier(score);
  return (
    <div className="w-20 shrink-0 text-right" aria-label={`${score}% match, ${tier.label.toLowerCase()}`}>
      <p className={cn("text-xl leading-none font-extrabold tabular-nums", tier.className)}>{score}%</p>
      <p className="mt-1 text-[11px] font-medium whitespace-nowrap text-muted-foreground">{tier.label}</p>
      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full", tier.bar)} style={{ width: `${Math.max(score, 4)}%` }} />
      </div>
    </div>
  );
}

function MatchCard({ match }) {
  const { user, profile, score, reasons, distanceKm } = match;
  const mode = MODES.find((m) => m.value === profile.mode);
  const ModeIcon = profile.mode === "online" ? Monitor : MapPin;
  const when = availabilitySummary(profile.availability);
  const extraSubjects = profile.subjects.length - 3;

  return (
    <li className="group flex flex-col rounded-3xl border bg-card p-5 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-card">
      <div className="flex items-start gap-3.5">
        <UserAvatar user={user} className="size-12 text-sm" />
        <div className="min-w-0 flex-1 pt-0.5">
          <Link to={`/users/${user.id}`} className="block truncate text-[17px] font-bold hover:text-primary">
            {user.name}
          </Link>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {profile.exam && (
              <span className="max-w-full truncate rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-foreground/80">
                {profile.exam}
              </span>
            )}
            {profile.level && (
              <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-foreground/80">{profile.level}</span>
            )}
          </div>
        </div>
        <MatchScore score={score} />
      </div>

      {reasons.length > 0 && (
        <ul className="mt-4 space-y-1.5 rounded-2xl bg-muted/50 p-3.5">
          {reasons.slice(0, 3).map((reason) => (
            <li key={reason} className="flex items-start gap-2 text-sm">
              <Check className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={2.5} />
              <span className="text-pretty">{reason}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 flex flex-wrap gap-1.5">
        {profile.subjects.slice(0, 3).map((s) => (
          <span key={s} className="max-w-full truncate rounded-full bg-cat-study-soft px-2.5 py-1 text-xs font-semibold text-cat-study">
            {s}
          </span>
        ))}
        {extraSubjects > 0 && (
          <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">+{extraSubjects}</span>
        )}
      </div>

      {profile.bio && <p className="mt-3 line-clamp-2 text-sm text-pretty text-muted-foreground">“{profile.bio}”</p>}

      <div className="mt-auto pt-4">
        <div className="space-y-1.5 border-t pt-4 text-xs text-muted-foreground">
          <p className="flex items-center gap-1.5">
            <ModeIcon className="size-3.5 shrink-0" />
            {mode?.label}
            {distanceKm != null && <span>· {distanceKm} km away</span>}
          </p>
          {when && (
            <p className="flex items-center gap-1.5">
              <CalendarClock className="size-3.5 shrink-0" />
              <span className="truncate">{when}</span>
            </p>
          )}
        </div>
        <Button asChild variant="outline" className="mt-4 w-full group-hover:border-primary/40">
          <Link to={`/users/${user.id}`}>View profile</Link>
        </Button>
      </div>
    </li>
  );
}

function MatchesSkeleton() {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <li key={i} className="space-y-4 rounded-3xl border bg-card p-5">
          <div className="flex items-center gap-3">
            <Skeleton className="size-12 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-3.5 w-1/2" />
            </div>
            <Skeleton className="h-9 w-16" />
          </div>
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-6 w-3/5 rounded-full" />
        </li>
      ))}
    </ul>
  );
}

/** "Your study profile" strip above the matches. */
function ProfileSummary({ profile }) {
  const mode = MODES.find((m) => m.value === profile.mode);
  const when = availabilitySummary(profile.availability);
  const facts = [
    { icon: GraduationCap, text: [profile.exam, profile.level].filter(Boolean).join(" · ") },
    { icon: mode?.icon ?? Users, text: mode?.label },
    { icon: CalendarClock, text: when ?? "No free time set" },
  ];
  return (
    <section className="flex flex-col gap-4 rounded-3xl border bg-card p-5 lg:flex-row lg:items-center lg:gap-8">
      <div className="flex min-w-0 items-center gap-3.5">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-cat-study-soft text-cat-study">
          <BookOpen className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Your study profile</p>
          <p className="truncate font-semibold">{profile.subjects.join(", ")}</p>
        </div>
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground lg:ml-auto">
        {facts.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-center gap-1.5">
            <Icon className="size-4 shrink-0" />
            {text}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Matches({ profile }) {
  const [subject, setSubject] = useState("");
  const [distance, setDistance] = useState("10");
  const filters = { subject: subject || undefined, distance };
  const { data, isPending, isError, error, refetch, isFetching, hasNextPage, fetchNextPage, isFetchingNextPage } = useStudyMatches(filters);
  const items = data?.pages.flatMap((p) => p.items) ?? [];
  const total = data?.pages[0]?.meta?.total ?? items.length;

  const subjectOptions = [{ value: "", label: "All subjects" }, ...profile.subjects.map((s) => ({ value: s, label: s }))];
  const showSubjects = profile.subjects.length > 1;
  const showDistance = profile.mode === "in_person";

  return (
    <div className="space-y-6">
      <ProfileSummary profile={profile} />

      {(showSubjects || showDistance) && (
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {showSubjects && <OptionChips name="Subject" options={subjectOptions} value={subject} onChange={setSubject} />}
          {showDistance && <OptionChips name="Distance" options={DISTANCE_OPTIONS} value={distance} onChange={setDistance} />}
        </div>
      )}

      <div>
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-bold" aria-live="polite">
            {isPending ? "Finding people…" : `${total} ${total === 1 ? "match" : "matches"}`}
          </h2>
          {!isPending && total > 0 && <p className="text-sm text-muted-foreground">Best matches first</p>}
        </div>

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
              <div className="mt-8 flex justify-center">
                <Button variant="outline" onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
                  {isFetchingNextPage ? "Loading…" : "Show more matches"}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/* ───────────────────────────── setup ───────────────────────────── */

const HOW_IT_WORKS = [
  { icon: BookOpen, title: "Same subjects and exam", text: "The core of every match." },
  { icon: CalendarClock, title: "Overlapping free time", text: "People free when you are rank higher." },
  { icon: MapPin, title: "Online or nearby", text: "In-person matches are sorted by distance." },
];

function HowMatchingWorks({ className }) {
  return (
    <aside className={cn("rounded-3xl border bg-card p-6", className)}>
      <span className="flex size-11 items-center justify-center rounded-2xl bg-cat-study-soft text-cat-study">
        <GraduationCap className="size-5" />
      </span>
      <h2 className="mt-4 text-lg font-bold text-balance">Find people preparing for the same thing</h2>
      <ul className="mt-5 space-y-4">
        {HOW_IT_WORKS.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex gap-3">
            <Icon className="mt-0.5 size-4.5 shrink-0 text-primary" />
            <div>
              <p className="text-sm font-semibold">{title}</p>
              <p className="text-sm text-muted-foreground">{text}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-6 flex items-start gap-2 border-t pt-4 text-xs text-muted-foreground">
        <EyeOff className="mt-0.5 size-3.5 shrink-0" />
        Your exact location is never shown. You can pause your profile at any time.
      </p>
    </aside>
  );
}

/* ───────────────────────────── page ───────────────────────────── */

export function StudyPage() {
  const { data: profile, isPending, isError, error, refetch } = useStudyProfile();
  const { data: me } = useMe();
  const [editing, setEditing] = useState(false);
  const showForm = !isPending && !isError && (!profile || editing);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-6 pb-16 sm:px-6 lg:px-10 lg:pt-10">
      <PageHeader
        title="Study mates"
        subtitle={
          showForm ? (profile ? "Update what you're preparing for" : "Tell us what you're preparing for") : "People who fit your study plans"
        }
        action={
          profile &&
          !editing && (
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil /> <span className="hidden sm:inline">Edit study profile</span>
              <span className="sr-only sm:hidden">Edit study profile</span>
            </Button>
          )
        }
      />

      <div className="mt-6">
        {isPending ? (
          <MatchesSkeleton />
        ) : isError ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : showForm ? (
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px] xl:gap-8">
            <div className="min-w-0">
              {!profile && <HowMatchingWorks className="mb-5 xl:hidden" />}
              <StudyProfileForm
                key={profile?.updatedAt ?? "new"}
                initial={profile}
                homeLocation={me?.homeLocation}
                onSaved={() => setEditing(false)}
                onCancel={profile ? () => setEditing(false) : undefined}
              />
            </div>
            <div className="hidden xl:block">
              <HowMatchingWorks className="sticky top-8" />
            </div>
          </div>
        ) : (
          <>
            {profile.isActive === false && (
              <p className="mb-5 flex items-center gap-2 rounded-2xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm font-medium text-warning">
                <EyeOff className="size-4 shrink-0" />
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
