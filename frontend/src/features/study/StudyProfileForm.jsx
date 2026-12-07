import { useState } from "react";
import {
  BookOpen,
  CalendarClock,
  Crosshair,
  GraduationCap,
  Loader2,
  MapPin,
  Monitor,
  Moon,
  PenLine,
  Shuffle,
  Sun,
  Sunrise,
  Sunset,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { getCurrentPosition } from "@/hooks/useUserLocation";
import { cn } from "@/lib/utils";
import { ApiError } from "@/services/api";
import { Field, FormSection, fieldA11y, ListInput, SegmentedControl, Toggle } from "@/features/create/FormBits";
import { useSaveStudyProfile } from "./useStudy";

// Same values as backend config/constants.js (WEEKDAYS, TIME_SLOTS, STUDY_LEVELS).
export const DAYS = [
  { id: "mon", label: "Mon" },
  { id: "tue", label: "Tue" },
  { id: "wed", label: "Wed" },
  { id: "thu", label: "Thu" },
  { id: "fri", label: "Fri" },
  { id: "sat", label: "Sat" },
  { id: "sun", label: "Sun" },
];
export const SLOTS = [
  { id: "morning", label: "Morning", short: "AM", icon: Sunrise },
  { id: "afternoon", label: "Afternoon", short: "Aft", icon: Sun },
  { id: "evening", label: "Evening", short: "Eve", icon: Sunset },
  { id: "night", label: "Night", short: "Night", icon: Moon },
];
const LEVELS = ["Beginner", "Intermediate", "Advanced"].map((l) => ({ value: l, label: l }));
export const MODES = [
  { value: "either", label: "Online or in person", short: "Either", description: "Happy with both", icon: Shuffle },
  { value: "in_person", label: "In person", short: "In person", description: "Meet nearby", icon: Users },
  { value: "online", label: "Online only", short: "Online", description: "Video calls only", icon: Monitor },
];
const SUBJECT_SUGGESTIONS = ["Data Structures & Algorithms", "System Design", "Physics", "Mathematics", "Indian Polity", "Quantitative Aptitude", "Pharmacology"];

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri"];
const PRESETS = [
  { label: "Weekday evenings", cells: WEEKDAYS.map((day) => [day, "evening"]) },
  { label: "Weekends", cells: ["sat", "sun"].flatMap((day) => ["morning", "afternoon", "evening"].map((slot) => [day, slot])) },
];

const dayOrder = (id) => DAYS.findIndex((d) => d.id === id);

/** Adds [day, slot] pairs to an availability list, keeping day order stable. */
function addCells(value, cells) {
  const map = new Map(value.map((a) => [a.day, new Set(a.slots)]));
  for (const [day, slot] of cells) {
    if (!map.has(day)) map.set(day, new Set());
    map.get(day).add(slot);
  }
  return [...map]
    .map(([day, slots]) => ({ day, slots: SLOTS.map((s) => s.id).filter((id) => slots.has(id)) }))
    .sort((a, b) => dayOrder(a.day) - dayOrder(b.day));
}

function AvailabilityGrid({ value, onChange }) {
  const has = (day, slot) => value.some((a) => a.day === day && a.slots.includes(slot));
  const toggle = (day, slot) => {
    const current = value.find((a) => a.day === day)?.slots ?? [];
    const slots = current.includes(slot) ? current.filter((s) => s !== slot) : [...current, slot];
    const rest = value.filter((a) => a.day !== day);
    // Drop days with no slots (the backend requires ≥ 1 slot per day).
    const next = slots.length ? [...rest, { day, slots }] : rest;
    onChange(next.sort((a, b) => dayOrder(a.day) - dayOrder(b.day)));
  };
  const count = value.reduce((n, a) => n + a.slots.length, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-0.5 text-xs font-medium text-muted-foreground">Quick fill</span>
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => onChange(addCells(value, p.cells))}
            className="rounded-full border bg-background px-3 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary-soft hover:text-primary"
          >
            {p.label}
          </button>
        ))}
        {count > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="rounded-full px-3 py-1 text-xs font-semibold text-muted-foreground hover:text-destructive"
          >
            Clear
          </button>
        )}
      </div>

      <div role="group" aria-label="Weekly availability" className="grid grid-cols-[auto_repeat(7,minmax(0,1fr))] gap-1.5">
        <span />
        {DAYS.map((d) => (
          <span key={d.id} className="pb-0.5 text-center text-xs font-semibold text-muted-foreground">
            {d.label}
          </span>
        ))}
        {SLOTS.map((slot) => {
          const Icon = slot.icon;
          return [
            <span key={slot.id} className="flex items-center gap-1.5 pr-2 text-xs font-semibold text-muted-foreground sm:text-sm">
              <Icon className="size-4 shrink-0" />
              <span className="hidden sm:inline">{slot.label}</span>
              <span className="sm:hidden">{slot.short}</span>
            </span>,
            ...DAYS.map((d) => {
              const on = has(d.id, slot.id);
              return (
                <button
                  key={`${d.id}-${slot.id}`}
                  type="button"
                  aria-pressed={on}
                  aria-label={`${d.label} ${slot.label}`}
                  onClick={() => toggle(d.id, slot.id)}
                  className={cn(
                    "h-10 rounded-lg transition-all focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none",
                    on ? "bg-primary shadow-sm" : "bg-muted/70 hover:bg-primary-soft"
                  )}
                />
              );
            }),
          ];
        })}
      </div>
      <p className="text-[13px] text-muted-foreground">
        {count ? `${count} time slot${count === 1 ? "" : "s"} selected. Overlapping slots rank higher.` : "Tap the times that usually work for you."}
      </p>
    </div>
  );
}

function ModeCards({ value, onChange }) {
  return (
    <div role="radiogroup" aria-label="Study mode" className="grid gap-2.5 sm:grid-cols-3">
      {MODES.map(({ value: v, label, description, icon: Icon }) => {
        const selected = value === v;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(v)}
            className={cn(
              "flex items-center gap-3 rounded-2xl border bg-background p-3.5 text-left transition-all focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none sm:flex-col sm:items-start",
              selected ? "border-primary ring-2 ring-primary/15" : "hover:border-foreground/20 hover:bg-muted/40"
            )}
          >
            <span
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-xl transition-colors",
                selected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
              )}
            >
              <Icon className="size-[18px]" />
            </span>
            <span>
              <span className="block text-sm font-bold">{label}</span>
              <span className="block text-xs text-muted-foreground">{description}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function StudyProfileForm({ initial, homeLocation, onSaved, onCancel }) {
  const [form, setForm] = useState(() => ({
    subjects: initial?.subjects ?? [],
    exam: initial?.exam ?? "",
    level: initial?.level ?? "Intermediate",
    availability: initial?.availability ?? [],
    mode: initial?.mode ?? "either",
    location: initial?.location ?? homeLocation ?? null,
    bio: initial?.bio ?? "",
    isActive: initial?.isActive ?? true,
  }));
  const [errors, setErrors] = useState({});
  const [locating, setLocating] = useState(false);
  const save = useSaveStudyProfile();
  const set = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    setErrors((e) => {
      const next = { ...e };
      Object.keys(patch).forEach((k) => delete next[k]);
      return next;
    });
  };

  const locate = async () => {
    setLocating(true);
    try {
      const { lat, lng } = await getCurrentPosition();
      set({ location: { lat: Math.round(lat * 1e5) / 1e5, lng: Math.round(lng * 1e5) / 1e5 } });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLocating(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.subjects.length) errs.subjects = "Add at least one subject.";
    if (form.mode === "in_person" && !form.location) errs.location = "Add your location to study in person.";
    setErrors(errs);
    if (Object.keys(errs).length) {
      document.getElementById(Object.keys(errs)[0])?.focus?.();
      return;
    }

    const payload = { ...form, exam: form.exam.trim(), bio: form.bio.trim() };
    if (!payload.location) delete payload.location;
    save.mutate(payload, {
      onSuccess: () => onSaved?.(),
      onError: (error) => {
        if (error instanceof ApiError && Array.isArray(error.details)) {
          const fieldErrs = {};
          for (const d of error.details) {
            const key = d.field?.split(".")[1];
            if (key) fieldErrs[key] = d.message;
          }
          setErrors(fieldErrs);
        }
      },
    });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <FormSection icon={BookOpen} title="What are you studying?" description="Matches are based on these. Add up to 10.">
        <Field id="subjects" error={errors.subjects} counter={`${form.subjects.length}/10`}>
          <ListInput
            id="subjects"
            pill
            items={form.subjects}
            onChange={(subjects) => set({ subjects })}
            placeholder="e.g. Organic Chemistry"
            max={10}
            maxLength={60}
            suggestions={SUBJECT_SUGGESTIONS}
          />
        </Field>
      </FormSection>

      <FormSection icon={GraduationCap} title="Exam and level" description="People preparing for the same exam rank higher.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="exam" label="Exam" optional>
            <Input {...fieldA11y("exam", errors.exam)} value={form.exam} maxLength={80} onChange={(e) => set({ exam: e.target.value })} placeholder="GATE, NEET PG, CAT…" />
          </Field>
          <Field id="level" label="Your level">
            <SegmentedControl name="Level" options={LEVELS} value={form.level} onChange={(level) => set({ level })} />
          </Field>
        </div>
      </FormSection>

      <FormSection icon={CalendarClock} title="When are you usually free?" description="Optional, but shared free time is the strongest signal.">
        <Field id="availability" error={errors.availability}>
          <AvailabilityGrid value={form.availability} onChange={(availability) => set({ availability })} />
        </Field>
      </FormSection>

      <FormSection icon={Users} title="How do you like to study?">
        <ModeCards value={form.mode} onChange={(mode) => set({ mode })} />

        {form.mode !== "online" && (
          <Field
            id="location"
            label="Where are you based?"
            error={errors.location}
            optional={form.mode === "either"}
            hint="Only used to measure distance. Your exact location is never shown."
          >
            {form.location ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border bg-background py-1.5 pr-1.5 pl-3">
                <span className="flex items-center gap-2 text-sm font-medium">
                  <MapPin className="size-4 text-primary" /> Location saved
                </span>
                <span className="flex gap-1">
                  <Button type="button" variant="ghost" size="sm" onClick={locate} disabled={locating}>
                    {locating ? <Loader2 className="animate-spin" /> : <Crosshair />} Update
                  </Button>
                  <Button type="button" variant="ghost" size="sm" onClick={() => set({ location: null })}>
                    Remove
                  </Button>
                </span>
              </div>
            ) : (
              <Button id="location" type="button" variant="outline" onClick={locate} disabled={locating}>
                {locating ? <Loader2 className="animate-spin" /> : <Crosshair />} Use my current location
              </Button>
            )}
          </Field>
        )}
      </FormSection>

      <FormSection icon={PenLine} title="About you" description="Optional. One line that helps people say yes.">
        <Field id="studyBio" counter={`${form.bio.length}/280`}>
          <Textarea id="studyBio" rows={3} maxLength={280} value={form.bio} onChange={(e) => set({ bio: e.target.value })} placeholder="Targeting 95+ percentile. Love explaining DP problems." />
        </Field>
        {initial && (
          <Toggle
            id="isActive"
            checked={form.isActive}
            onChange={(isActive) => set({ isActive })}
            label="Show me in matches"
            description="Turn off to pause. You'll stop appearing in other people's results."
          />
        )}
      </FormSection>

      {/* Sticky save bar (above the mobile tab bar) */}
      <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 -mx-4 flex items-center justify-end gap-2 border-t bg-background/95 px-4 py-3 backdrop-blur-md sm:mx-0 sm:rounded-2xl sm:border sm:px-3 lg:bottom-4">
        <p className="mr-auto hidden text-sm text-muted-foreground sm:block">
          {form.subjects.length ? `${form.subjects.length} subject${form.subjects.length === 1 ? "" : "s"} · ${form.level}` : "Add a subject to get matches"}
        </p>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={save.isPending} className="min-w-36">
          {save.isPending ? (
            <>
              <Loader2 className="animate-spin" /> Saving…
            </>
          ) : initial ? (
            "Save changes"
          ) : (
            "Find study mates"
          )}
        </Button>
      </div>
    </form>
  );
}
