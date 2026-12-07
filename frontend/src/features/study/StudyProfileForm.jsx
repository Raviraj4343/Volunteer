import { useState } from "react";
import { Crosshair, Loader2, MapPin } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { getCurrentPosition } from "@/hooks/useUserLocation";
import { cn } from "@/lib/utils";
import { ApiError } from "@/services/api";
import { Field, fieldA11y, ListInput, OptionChips, Toggle } from "@/features/create/FormBits";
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
  { id: "morning", label: "Morning", short: "AM" },
  { id: "afternoon", label: "Afternoon", short: "Aft" },
  { id: "evening", label: "Evening", short: "Eve" },
  { id: "night", label: "Night", short: "Night" },
];
const LEVELS = ["Beginner", "Intermediate", "Advanced"].map((l) => ({ value: l, label: l }));
export const MODES = [
  { value: "either", label: "Online or in person" },
  { value: "in_person", label: "In person" },
  { value: "online", label: "Online only" },
];
const SUBJECT_SUGGESTIONS = ["Data Structures & Algorithms", "System Design", "Physics", "Mathematics", "Indian Polity", "Quantitative Aptitude", "Pharmacology"];

function AvailabilityGrid({ value, onChange }) {
  const has = (day, slot) => value.some((a) => a.day === day && a.slots.includes(slot));
  const toggle = (day, slot) => {
    const current = value.find((a) => a.day === day)?.slots ?? [];
    const slots = current.includes(slot) ? current.filter((s) => s !== slot) : [...current, slot];
    const rest = value.filter((a) => a.day !== day);
    // Keep day order stable, and drop days with no slots (the backend requires ≥ 1 slot per day).
    const next = slots.length ? [...rest, { day, slots }] : rest;
    onChange(next.sort((a, b) => DAYS.findIndex((d) => d.id === a.day) - DAYS.findIndex((d) => d.id === b.day)));
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[420px] border-separate border-spacing-1 text-sm">
        <thead>
          <tr>
            <th className="w-20" />
            {DAYS.map((d) => (
              <th key={d.id} scope="col" className="pb-1 font-semibold text-muted-foreground">
                {d.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {SLOTS.map((slot) => (
            <tr key={slot.id}>
              <th scope="row" className="pr-2 text-left font-semibold text-muted-foreground">
                {slot.label}
              </th>
              {DAYS.map((d) => {
                const on = has(d.id, slot.id);
                return (
                  <td key={d.id}>
                    <button
                      type="button"
                      aria-pressed={on}
                      aria-label={`${d.label} ${slot.label}`}
                      onClick={() => toggle(d.id, slot.id)}
                      className={cn("h-9 w-full rounded-lg border transition-colors", on ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}
                    >
                      {on ? "✓" : ""}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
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
    if (Object.keys(errs).length) return;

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
    <form onSubmit={submit} noValidate className="space-y-7">
      <Field id="subjects" label="What are you studying?" error={errors.subjects} hint="Add up to 10 subjects. Matches are based on these.">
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

      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="exam" label="Exam" optional hint="Same exam = stronger match.">
          <Input {...fieldA11y("exam", errors.exam)} value={form.exam} maxLength={80} onChange={(e) => set({ exam: e.target.value })} placeholder="GATE, NEET PG, CAT…" />
        </Field>
        <Field id="level" label="Your level">
          <OptionChips name="Level" options={LEVELS} value={form.level} onChange={(level) => set({ level })} />
        </Field>
      </div>

      <Field id="availability" label="When are you free?" optional hint="Tap the times that usually work. Overlapping slots rank higher." error={errors.availability}>
        <AvailabilityGrid value={form.availability} onChange={(availability) => set({ availability })} />
      </Field>

      <Field id="mode" label="How do you like to study?">
        <OptionChips name="Study mode" options={MODES} value={form.mode} onChange={(mode) => set({ mode })} />
      </Field>

      {form.mode !== "online" && (
        <Field id="location" label="Where are you based?" error={errors.location} optional={form.mode === "either"} hint="Only used to measure distance. Your exact location is never shown.">
          {form.location ? (
            <div className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5">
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
            <Button type="button" variant="outline" onClick={locate} disabled={locating}>
              {locating ? <Loader2 className="animate-spin" /> : <Crosshair />} Use my current location
            </Button>
          )}
        </Field>
      )}

      <Field id="studyBio" label="A line about you" optional>
        <Textarea id="studyBio" rows={3} maxLength={280} value={form.bio} onChange={(e) => set({ bio: e.target.value })} placeholder="Targeting 95+ percentile. Love explaining DP problems." />
      </Field>

      {initial && (
        <Toggle
          id="isActive"
          checked={form.isActive}
          onChange={(isActive) => set({ isActive })}
          label="Show me in matches"
          description="Turn off to pause — you'll stop appearing in other people's results."
        />
      )}

      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" size="lg" disabled={save.isPending}>
          {save.isPending ? "Saving…" : initial ? "Save changes" : "Find study mates"}
        </Button>
      </div>
    </form>
  );
}
