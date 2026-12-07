import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { addDays, format, isValid, parse } from "date-fns";
import { ArrowLeft, ArrowRight, CalendarDays, Check, ImagePlus, Loader2, MapPin, Trash2, Users, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { CategoryBadge } from "@/components/common/CategoryBadge";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { CATEGORY_LIST } from "@/config/categories";
import { useUserLocation } from "@/hooks/useUserLocation";
import { formatDuration, formatMissionDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ApiError, getErrorMessage, uploadsApi } from "@/services/api";
import { useCreateMission, useMission, useUpdateMission } from "@/features/missions/hooks/useMissions";
import { MissionCover } from "@/features/missions/components/MissionCover";
import { Field, fieldA11y, ListInput, NumberStepper, OptionChips, Toggle } from "./FormBits";
import { LocationPicker } from "./LocationPicker";

const DRAFT_KEY = "volunteer.missionDraft.v1";

const STEPS = [
  { id: "what", title: "What's the mission?", short: "Basics" },
  { id: "when", title: "When and where?", short: "Time & place" },
  { id: "details", title: "A few more details", short: "Details" },
  { id: "review", title: "Review and publish", short: "Review" },
];

const DURATIONS = [
  { value: 1, label: "1 hr" },
  { value: 2, label: "2 hrs" },
  { value: 3, label: "3 hrs" },
  { value: 4, label: "4 hrs" },
  { value: 6, label: "Half day" },
];

const LEVELS = ["Beginner", "Intermediate", "Advanced"].map((l) => ({ value: l, label: l }));

const REQUIREMENT_SUGGESTIONS = {
  volunteer: ["Closed-toe shoes", "Reusable water bottle", "Sunscreen", "Gloves"],
  study: ["Laptop", "Notebook and pen", "Charger"],
  event: ["RSVP on time", "Bring a friend"],
  help: ["Be on time", "Phone with data"],
};
const TAG_SUGGESTIONS = {
  volunteer: ["Environment", "Outdoors", "Beginner friendly", "Kids welcome"],
  study: ["Placements", "Exam prep", "Beginner", "Intermediate"],
  event: ["Meetup", "Free", "Networking"],
  help: ["Elderly", "Quick task", "Urgent"],
};

/* ───────────────────────────── form state ───────────────────────────── */

function emptyForm() {
  const tomorrow = addDays(new Date(), 1);
  return {
    category: null,
    title: "",
    description: "",
    date: format(tomorrow, "yyyy-MM-dd"),
    time: "09:00",
    durationHours: 2,
    location: { name: "", area: "", city: "", lat: null, lng: null },
    spotsTotal: 10,
    requirements: [],
    tags: [],
    urgent: false,
    study: { subject: "", exam: "", level: "Intermediate" },
    coverImage: null,
  };
}

function formFromMission(m) {
  const start = new Date(m.startsAt);
  return {
    category: m.category,
    title: m.title,
    description: m.description ?? "",
    date: format(start, "yyyy-MM-dd"),
    time: format(start, "HH:mm"),
    durationHours: m.durationHours,
    location: { ...m.location },
    spotsTotal: m.spotsTotal,
    requirements: m.requirements ?? [],
    tags: m.tags ?? [],
    urgent: Boolean(m.urgent),
    study: { subject: "", exam: "", level: "Intermediate", ...m.study },
    coverImage: m.coverImage ? { url: m.coverImage.url, publicId: m.coverImage.publicId } : null,
  };
}

function startsAtOf(form) {
  const d = parse(`${form.date} ${form.time}`, "yyyy-MM-dd HH:mm", new Date());
  return isValid(d) ? d : null;
}

/** Mirrors backend/src/validators/mission.validator.js so most errors are caught before sending. */
function validateStep(stepId, form) {
  const e = {};
  if (stepId === "what") {
    if (!form.category) e.category = "Pick what kind of mission this is.";
    const title = form.title.trim();
    if (title.length < 5) e.title = "Give it a title of at least 5 characters.";
    else if (title.length > 100) e.title = "Keep the title under 100 characters.";
    if (form.description.length > 2000) e.description = "Keep the description under 2000 characters.";
  }
  if (stepId === "when") {
    const start = startsAtOf(form);
    if (!start) e.date = "Pick a date and time.";
    else if (start <= new Date()) e.date = "Pick a time in the future.";
    if (!(form.durationHours >= 0.5 && form.durationHours <= 24)) e.durationHours = "Duration must be between 30 minutes and 24 hours.";
    if (form.location.lat == null) e.pin = "Drop a pin on the map.";
    if (!form.location.name.trim()) e.locationName = "Name the meeting point so people can find it.";
    if (!form.location.city.trim()) e.city = "Add the city.";
  }
  if (stepId === "details") {
    if (!(form.spotsTotal >= 2 && form.spotsTotal <= 500)) e.spotsTotal = "Spots must be between 2 and 500.";
    if (form.category === "study" && !form.study.subject.trim()) e.subject = "Add the subject you'll study.";
  }
  return e;
}

function toPayload(form) {
  const payload = {
    title: form.title.trim(),
    description: form.description.trim(),
    category: form.category,
    location: {
      name: form.location.name.trim(),
      area: form.location.area.trim(),
      city: form.location.city.trim(),
      lat: form.location.lat,
      lng: form.location.lng,
    },
    startsAt: startsAtOf(form).toISOString(),
    durationHours: Number(form.durationHours),
    spotsTotal: Number(form.spotsTotal),
    requirements: form.requirements,
    tags: form.tags,
    urgent: form.urgent,
  };
  if (form.category === "study") {
    payload.study = { subject: form.study.subject.trim(), level: form.study.level };
    if (form.study.exam.trim()) payload.study.exam = form.study.exam.trim();
  }
  if (form.coverImage) payload.coverImage = { url: form.coverImage.url, publicId: form.coverImage.publicId };
  return payload;
}

/** Backend 422 → { "body.location.city": "…" } → our field keys. */
function serverErrorsToFields(error) {
  const map = {
    "body.title": "title",
    "body.description": "description",
    "body.category": "category",
    "body.startsAt": "date",
    "body.durationHours": "durationHours",
    "body.location.name": "locationName",
    "body.location.city": "city",
    "body.location.lat": "pin",
    "body.location.lng": "pin",
    "body.spotsTotal": "spotsTotal",
    "body.study.subject": "subject",
  };
  const fields = {};
  for (const { field, message } of Array.isArray(error?.details) ? error.details : []) {
    const key = map[field] ?? Object.entries(map).find(([prefix]) => field?.startsWith(prefix))?.[1];
    if (key) fields[key] = message;
  }
  return fields;
}

const STEP_OF_FIELD = { category: 0, title: 0, description: 0, date: 1, durationHours: 1, pin: 1, locationName: 1, city: 1, spotsTotal: 2, subject: 2 };

/* ───────────────────────────── steps ───────────────────────────── */

function StepWhat({ form, set, errors }) {
  return (
    <div className="space-y-7">
      <Field id="category" label="Category" error={errors.category}>
        <div role="radiogroup" aria-label="Category" className="grid grid-cols-2 gap-3">
          {CATEGORY_LIST.map((cat) => {
            const Icon = cat.icon;
            const selected = form.category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => set({ category: cat.id })}
                className={cn(
                  "flex flex-col items-start gap-3 rounded-2xl border p-4 text-left transition-all",
                  selected ? "border-primary bg-primary-soft ring-2 ring-primary/20" : "hover:bg-muted"
                )}
              >
                <span className={cn("flex size-10 items-center justify-center rounded-xl", cat.className)}>
                  <Icon className="size-5" />
                </span>
                <span>
                  <span className="block font-bold">{cat.label}</span>
                  <span className="block text-sm text-muted-foreground">{cat.description}</span>
                </span>
              </button>
            );
          })}
        </div>
      </Field>

      <Field id="title" label="Title" error={errors.title} hint="Short and specific works best, e.g. “Ulsoor Lake shoreline cleanup”.">
        <Input {...fieldA11y("title", errors.title)} value={form.title} maxLength={100} onChange={(e) => set({ title: e.target.value })} placeholder="What are you doing?" />
      </Field>

      <Field
        id="description"
        label="Description"
        optional
        error={errors.description}
        hint={`${form.description.length}/2000 · What will you do, who is it for, what's provided?`}
      >
        <Textarea
          {...fieldA11y("description", errors.description)}
          value={form.description}
          maxLength={2000}
          rows={5}
          onChange={(e) => set({ description: e.target.value })}
          placeholder="We're clearing plastic along the shoreline. Gloves and bags provided…"
        />
      </Field>
    </div>
  );
}

function StepWhen({ form, set, errors, center }) {
  const setLocation = (patch) => set({ location: { ...form.location, ...patch } });
  const customDuration = !DURATIONS.some((d) => d.value === form.durationHours);

  return (
    <div className="space-y-7">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="date" label="Date" error={errors.date}>
          <Input
            {...fieldA11y("date", errors.date)}
            type="date"
            value={form.date}
            min={format(new Date(), "yyyy-MM-dd")}
            onChange={(e) => set({ date: e.target.value })}
          />
        </Field>
        <Field id="time" label="Start time">
          <Input id="time" type="time" value={form.time} step={900} onChange={(e) => set({ time: e.target.value })} />
        </Field>
      </div>

      <Field id="duration" label="How long will it take?" error={errors.durationHours}>
        <OptionChips name="Duration" options={DURATIONS} value={form.durationHours} onChange={(v) => set({ durationHours: v })} />
        <div className="flex items-center gap-2 pt-1 text-sm text-muted-foreground">
          <span>Or exactly</span>
          <Input
            id="duration"
            type="number"
            min={0.5}
            max={24}
            step={0.5}
            value={form.durationHours}
            onChange={(e) => set({ durationHours: Number(e.target.value) })}
            className={cn("h-9 w-20", customDuration && "border-primary")}
          />
          <span>hours</span>
        </div>
      </Field>

      <Field id="pin" label="Meeting point" error={errors.pin}>
        <LocationPicker value={form.location} onChange={setLocation} center={center} invalid={Boolean(errors.pin)} />
      </Field>

      <Field id="locationName" label="Place name" error={errors.locationName} hint="What people will look for, e.g. “Boat Club gate”.">
        <Input
          {...fieldA11y("locationName", errors.locationName)}
          value={form.location.name}
          maxLength={120}
          onChange={(e) => setLocation({ name: e.target.value })}
          placeholder="Ulsoor Lake, Boat Club gate"
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="area" label="Area / neighbourhood" optional>
          <Input id="area" value={form.location.area} maxLength={80} onChange={(e) => setLocation({ area: e.target.value })} placeholder="Halasuru" />
        </Field>
        <Field id="city" label="City" error={errors.city}>
          <Input {...fieldA11y("city", errors.city)} value={form.location.city} maxLength={60} onChange={(e) => setLocation({ city: e.target.value })} placeholder="Bengaluru" />
        </Field>
      </div>
    </div>
  );
}

function CoverUpload({ value, onChange, category }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  const onFile = async (file) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return toast.error("Please choose a JPG, PNG or WebP image.");
    if (file.size > 5 * 1024 * 1024) return toast.error("That image is over 5 MB. Try a smaller one.");
    setUploading(true);
    try {
      const image = await uploadsApi.image(file);
      onChange({ url: image.url, publicId: image.publicId });
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div>
      <MissionCover category={category ?? "volunteer"} imageUrl={value?.url} className="aspect-[16/9] rounded-2xl border">
        {uploading && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/60 backdrop-blur-sm">
            <Loader2 className="size-7 animate-spin text-primary" />
          </div>
        )}
        <div className="absolute bottom-3 left-3 flex gap-2">
          <Button type="button" size="sm" variant="outline" className="bg-background" onClick={() => inputRef.current?.click()} disabled={uploading}>
            <ImagePlus /> {value ? "Change photo" : "Add a photo"}
          </Button>
          {value && (
            <Button type="button" size="sm" variant="outline" className="bg-background" onClick={() => onChange(null)} disabled={uploading}>
              <Trash2 /> Remove
            </Button>
          )}
        </div>
      </MissionCover>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} aria-label="Cover photo" />
      <p className="mt-2 text-xs text-muted-foreground">JPG, PNG or WebP up to 5 MB. Without a photo we'll use the category illustration.</p>
    </div>
  );
}

function StepDetails({ form, set, errors }) {
  const setStudy = (patch) => set({ study: { ...form.study, ...patch } });
  return (
    <div className="space-y-7">
      <Field id="spotsTotal" label="How many people, including you?" error={errors.spotsTotal} hint="You count as the first spot.">
        <NumberStepper id="spotsTotal" label="spots" value={form.spotsTotal} min={2} max={500} onChange={(v) => set({ spotsTotal: v })} />
      </Field>

      {form.category === "study" && (
        <div className="space-y-5 rounded-2xl bg-cat-study-soft/60 p-4 sm:p-5">
          <Field id="subject" label="Subject" error={errors.subject}>
            <Input {...fieldA11y("subject", errors.subject)} value={form.study.subject} maxLength={80} onChange={(e) => setStudy({ subject: e.target.value })} placeholder="Data Structures & Algorithms" className="bg-background" />
          </Field>
          <Field id="exam" label="Exam" optional>
            <Input id="exam" value={form.study.exam} maxLength={80} onChange={(e) => setStudy({ exam: e.target.value })} placeholder="GATE, NEET PG, campus placements…" className="bg-background" />
          </Field>
          <Field id="level" label="Level">
            <OptionChips name="Level" options={LEVELS} value={form.study.level} onChange={(v) => setStudy({ level: v })} />
          </Field>
        </div>
      )}

      <Field id="requirements" label="What should people bring?" optional>
        <ListInput
          id="requirements"
          items={form.requirements}
          onChange={(requirements) => set({ requirements })}
          placeholder="e.g. Closed-toe shoes"
          max={10}
          maxLength={120}
          suggestions={REQUIREMENT_SUGGESTIONS[form.category] ?? []}
        />
      </Field>

      <Field id="tags" label="Tags" optional hint="Help people find your mission in search.">
        <ListInput
          id="tags"
          pill
          items={form.tags}
          onChange={(tags) => set({ tags })}
          placeholder="Add a tag"
          max={8}
          maxLength={30}
          suggestions={TAG_SUGGESTIONS[form.category] ?? []}
        />
      </Field>

      <Toggle
        id="urgent"
        checked={form.urgent}
        onChange={(urgent) => set({ urgent })}
        label="Mark as urgent"
        description="Urgent missions are shown first. Use it only when help is needed soon."
      />

      <Field id="cover" label="Cover photo" optional>
        <CoverUpload value={form.coverImage} onChange={(coverImage) => set({ coverImage })} category={form.category} />
      </Field>
    </div>
  );
}

function ReviewRow({ icon: Icon, children, onEdit }) {
  return (
    <div className="flex items-start gap-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted">
        <Icon className="size-5" />
      </span>
      <div className="min-w-0 flex-1 pt-0.5">{children}</div>
      <Button type="button" variant="link" size="sm" onClick={onEdit} className="h-auto px-0">
        Edit
      </Button>
    </div>
  );
}

function StepReview({ form, goTo }) {
  const start = startsAtOf(form);
  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-3xl border shadow-card">
        <MissionCover category={form.category} imageUrl={form.coverImage?.url} className="aspect-[16/8] rounded-none" />
        <div className="p-5">
          <CategoryBadge category={form.category} />
          <h2 className="mt-2 text-xl font-bold">{form.title}</h2>
          {form.description && <p className="mt-2 line-clamp-4 text-[15px] whitespace-pre-line text-muted-foreground">{form.description}</p>}
        </div>
      </div>

      <div className="space-y-5">
        <ReviewRow icon={CalendarDays} onEdit={() => goTo(1)}>
          <p className="font-semibold">{start ? formatMissionDate(start.toISOString()) : "—"}</p>
          <p className="text-sm text-muted-foreground">Takes about {formatDuration(form.durationHours)}</p>
        </ReviewRow>
        <ReviewRow icon={MapPin} onEdit={() => goTo(1)}>
          <p className="font-semibold">{form.location.name}</p>
          <p className="text-sm text-muted-foreground">{[form.location.area, form.location.city].filter(Boolean).join(", ")}</p>
        </ReviewRow>
        <ReviewRow icon={Users} onEdit={() => goTo(2)}>
          <p className="font-semibold">{form.spotsTotal} spots</p>
          <p className="text-sm text-muted-foreground">
            {[
              form.urgent && "Urgent",
              form.requirements.length && `${form.requirements.length} thing${form.requirements.length > 1 ? "s" : ""} to bring`,
              form.tags.length && `${form.tags.length} tag${form.tags.length > 1 ? "s" : ""}`,
              form.category === "study" && form.study.subject,
            ]
              .filter(Boolean)
              .join(" · ") || "No extra details"}
          </p>
        </ReviewRow>
      </div>

      <p className="rounded-2xl bg-muted p-4 text-sm text-muted-foreground">
        By publishing you agree to meet in a safe, public place and to be there on time. People who join can message the group chat right away.
      </p>
    </div>
  );
}

/* ───────────────────────────── page ───────────────────────────── */

function loadDraft() {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    return raw ? { ...emptyForm(), ...JSON.parse(raw) } : null;
  } catch {
    return null;
  }
}

function Wizard({ initial, editing, missionId }) {
  const navigate = useNavigate();
  const center = useUserLocation();
  const [form, setForm] = useState(initial);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState({});
  const [dirty, setDirty] = useState(false);
  const [done, setDone] = useState(false);
  const create = useCreateMission();
  const update = useUpdateMission(missionId);
  const saving = create.isPending || update.isPending;
  const headingRef = useRef(null);

  const set = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    setDirty(true);
    // Clear errors for the fields being edited.
    setErrors((e) => {
      const next = { ...e };
      Object.keys(patch).forEach((k) => delete next[k]);
      if (patch.location) ["pin", "locationName", "city"].forEach((k) => delete next[k]);
      if (patch.date || patch.time) delete next.date;
      if (patch.study) delete next.subject;
      return next;
    });
  };

  // Save new-mission drafts so a refresh or accidental back doesn't lose work.
  useEffect(() => {
    if (!editing && dirty) sessionStorage.setItem(DRAFT_KEY, JSON.stringify(form));
  }, [form, dirty, editing]);

  // Warn before closing/reloading the tab with unsaved edits. (In-app navigation is
  // covered by the saved draft; a blocking dialog would need React Router's data router.)
  useEffect(() => {
    if (!dirty || done) return;
    const warn = (e) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, done]);

  useEffect(() => {
    headingRef.current?.focus();
    window.scrollTo({ top: 0 });
  }, [step]);

  const next = () => {
    const stepErrors = validateStep(STEPS[step].id, form);
    setErrors(stepErrors);
    if (Object.keys(stepErrors).length) {
      document.getElementById(Object.keys(stepErrors)[0] === "pin" ? "pin" : Object.keys(stepErrors)[0])?.focus?.();
      return;
    }
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const submit = async () => {
    // Re-check every step (the user may have jumped back with "Edit").
    for (let i = 0; i < STEPS.length - 1; i++) {
      const stepErrors = validateStep(STEPS[i].id, form);
      if (Object.keys(stepErrors).length) {
        setErrors(stepErrors);
        setStep(i);
        return;
      }
    }
    const payload = toPayload(form);
    try {
      if (editing) {
        await update.mutateAsync(payload);
        setDone(true);
        navigate(`/missions/${missionId}`, { replace: true });
      } else {
        const mission = await create.mutateAsync(payload);
        setDone(true);
        sessionStorage.removeItem(DRAFT_KEY);
        toast.success("Your mission is live! 🎉", { description: "Share it so people nearby can join." });
        navigate(`/missions/${mission.id}`, { replace: true });
      }
    } catch (error) {
      const fieldErrors = error instanceof ApiError && error.status === 422 ? serverErrorsToFields(error) : {};
      if (Object.keys(fieldErrors).length) {
        setErrors(fieldErrors);
        setStep(Math.min(...Object.keys(fieldErrors).map((k) => STEP_OF_FIELD[k] ?? 3)));
        toast.error("Please fix the highlighted fields.");
      } else {
        toast.error(getErrorMessage(error));
      }
    }
  };

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  return (
    <div className="mx-auto max-w-2xl px-4 pt-4 pb-40 sm:px-6 lg:pt-10 lg:pb-16">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="icon" asChild aria-label="Close">
          <Link to={editing ? `/missions/${missionId}` : "/home"}>
            <X className="size-5" />
          </Link>
        </Button>
        <p className="text-sm font-semibold text-muted-foreground">
          {editing ? "Edit mission" : "New mission"} · Step {step + 1} of {STEPS.length}
        </p>
        <span className="size-10" />
      </div>

      {/* Progress */}
      <ol className="mt-4 grid grid-cols-4 gap-2" aria-label="Progress">
        {STEPS.map((s, i) => (
          <li key={s.id}>
            <button
              type="button"
              disabled={i > step}
              onClick={() => i < step && setStep(i)}
              className="w-full text-left disabled:cursor-default"
              aria-current={i === step ? "step" : undefined}
            >
              <span className={cn("block h-1.5 rounded-full transition-colors", i <= step ? "bg-primary" : "bg-muted")} />
              <span className={cn("mt-1.5 hidden text-xs font-semibold sm:block", i === step ? "text-foreground" : "text-muted-foreground")}>
                {i < step && <Check className="mr-0.5 inline size-3" />}
                {s.short}
              </span>
            </button>
          </li>
        ))}
      </ol>

      <h1 ref={headingRef} tabIndex={-1} className="mt-8 text-2xl font-bold tracking-tight outline-none sm:text-3xl">
        {current.title}
      </h1>

      <form
        className="mt-6"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          isLast ? submit() : next();
        }}
      >
        {current.id === "what" && <StepWhat form={form} set={set} errors={errors} />}
        {current.id === "when" && <StepWhen form={form} set={set} errors={errors} center={center} />}
        {current.id === "details" && <StepDetails form={form} set={set} errors={errors} />}
        {current.id === "review" && <StepReview form={form} goTo={setStep} />}

        {/* Footer: fixed above the tab bar on mobile, inline on desktop */}
        <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-[450] border-t bg-background/95 px-4 py-3 backdrop-blur-md lg:static lg:mt-10 lg:border-0 lg:bg-transparent lg:p-0">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
            <Button type="button" variant="ghost" onClick={() => setStep((s) => s - 1)} disabled={step === 0 || saving} className={cn(step === 0 && "invisible")}>
              <ArrowLeft /> Back
            </Button>
            <Button type="submit" size="lg" disabled={saving} className="min-w-36">
              {saving ? (
                <>
                  <Loader2 className="animate-spin" /> {editing ? "Saving…" : "Publishing…"}
                </>
              ) : isLast ? (
                editing ? "Save changes" : "Publish mission"
              ) : (
                <>
                  Next <ArrowRight />
                </>
              )}
            </Button>
          </div>
        </div>
      </form>

    </div>
  );
}

/** /create → new mission (restores a draft). /missions/:missionId/edit → edit (host only). */
export function MissionFormPage() {
  const { missionId } = useParams();
  const editing = Boolean(missionId);
  const { data: mission, isPending, isError, error, refetch } = useMission(missionId);
  const draft = useMemo(() => (editing ? null : loadDraft()), [editing]);

  if (!editing) return <Wizard initial={draft ?? emptyForm()} editing={false} />;

  if (isPending) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 px-4 pt-10 sm:px-6" aria-hidden>
        <Skeleton className="h-2 w-full" />
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
    );
  }
  if (isError) return <ErrorState error={error} onRetry={error?.status === 404 ? undefined : refetch} />;
  if (!mission.isHost) {
    return <EmptyState title="Only the host can edit this mission" action={<Button asChild><Link to={`/missions/${missionId}`}>Back to mission</Link></Button>} />;
  }
  if (mission.status !== "upcoming") {
    return <EmptyState title="This mission can't be edited anymore" description="Only upcoming missions can be changed." action={<Button asChild><Link to={`/missions/${missionId}`}>Back to mission</Link></Button>} />;
  }
  return <Wizard initial={formFromMission(mission)} editing missionId={missionId} />;
}
