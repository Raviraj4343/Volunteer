import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { addDays, format, isValid, parse } from "date-fns";
import {
  ArrowLeft,
  ArrowRight,
  Backpack,
  CalendarDays,
  Check,
  Eye,
  GraduationCap,
  ImagePlus,
  ImageUp,
  LayoutGrid,
  Lightbulb,
  Loader2,
  MapPin,
  Pencil,
  PenLine,
  ShieldCheck,
  Siren,
  Trash2,
  Users,
  X,
} from "lucide-react";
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
import { Field, FormSection, fieldA11y, ListInput, NumberStepper, OptionChips, SegmentedControl, Toggle } from "./FormBits";
import { LocationPicker } from "./LocationPicker";

const DRAFT_KEY = "volunteer.missionDraft.v1";

const STEPS = [
  { id: "what", title: "What's the mission?", subtitle: "Pick a category and give it a clear name.", short: "Basics" },
  { id: "when", title: "When and where?", subtitle: "Set the time and drop a pin on the exact meeting point.", short: "Time & place" },
  { id: "details", title: "A few more details", subtitle: "Group size, what to bring and how it looks.", short: "Details" },
  { id: "review", title: "Review and publish", subtitle: "Check everything once. You can still edit it after publishing.", short: "Review" },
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
    <div className="space-y-5">
      <FormSection icon={LayoutGrid} title="Category" description="What kind of mission is this?">
        <Field id="category" error={errors.category}>
          <div role="radiogroup" aria-label="Category" className="grid gap-3 sm:grid-cols-2">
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
                    "relative flex items-center gap-3.5 rounded-2xl border bg-background p-4 text-left transition-all focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none",
                    selected ? "border-primary ring-2 ring-primary/15" : "hover:border-foreground/20 hover:bg-muted/40"
                  )}
                >
                  <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl", cat.className)}>
                    <Icon className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1 pr-6">
                    <span className="block font-bold">{cat.label}</span>
                    <span className="block text-sm text-muted-foreground">{cat.description}</span>
                  </span>
                  <span
                    aria-hidden
                    className={cn(
                      "absolute top-3 right-3 flex size-5 items-center justify-center rounded-full border transition-all",
                      selected ? "border-primary bg-primary text-primary-foreground" : "border-input"
                    )}
                  >
                    {selected && <Check className="size-3" strokeWidth={3.5} />}
                  </span>
                </button>
              );
            })}
          </div>
        </Field>
      </FormSection>

      <FormSection icon={PenLine} title="Name and description" description="A clear name is the main thing people see in the list.">
        <Field
          id="title"
          label="Title"
          error={errors.title}
          counter={`${form.title.length}/100`}
          hint="Short and specific works best, e.g. “Saturday lake shoreline cleanup”."
        >
          <Input
            {...fieldA11y("title", errors.title)}
            value={form.title}
            maxLength={100}
            onChange={(e) => set({ title: e.target.value })}
            placeholder="What are you doing?"
          />
        </Field>

        <Field
          id="description"
          label="Description"
          optional
          error={errors.description}
          counter={`${form.description.length}/2000`}
          hint="What will you do, who is it for, and what's provided?"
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
      </FormSection>
    </div>
  );
}

function StepWhen({ form, set, errors, center }) {
  const setLocation = (patch) => set({ location: { ...form.location, ...patch } });
  const [custom, setCustom] = useState(() => !DURATIONS.some((d) => d.value === form.durationHours));
  const start = startsAtOf(form);
  const end = start && form.durationHours > 0 ? new Date(start.getTime() + form.durationHours * 3600_000) : null;

  return (
    <div className="space-y-5">
      <FormSection icon={CalendarDays} title="Date and time">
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

        <Field
          id="duration"
          label="How long will it take?"
          error={errors.durationHours}
          hint={end && !errors.date ? `Ends around ${format(end, "h:mm a")}${format(end, "yyyy-MM-dd") !== form.date ? " the next day" : ""}.` : undefined}
        >
          <OptionChips
            name="Duration"
            options={[...DURATIONS, { value: "custom", label: "Custom" }]}
            value={custom ? "custom" : form.durationHours}
            onChange={(v) => {
              if (v === "custom") return setCustom(true);
              setCustom(false);
              set({ durationHours: v });
            }}
          />
          {custom && (
            <div className="flex items-center gap-2 pt-1 text-sm text-muted-foreground duration-200 animate-in fade-in-0">
              <Input
                id="duration"
                type="number"
                min={0.5}
                max={24}
                step={0.5}
                value={form.durationHours}
                onChange={(e) => set({ durationHours: Number(e.target.value) })}
                className="h-10 w-24"
                autoFocus
              />
              <span>hours (30 min to 24 hrs)</span>
            </div>
          )}
        </Field>
      </FormSection>

      <FormSection icon={MapPin} title="Meeting point" description="Drop a pin on the exact spot. Members check in within 300 m of it.">
        <Field id="pin" error={errors.pin}>
          <LocationPicker value={form.location} onChange={setLocation} center={center} invalid={Boolean(errors.pin)} />
        </Field>

        <Field id="locationName" label="Place name" error={errors.locationName} hint="What people will look for, e.g. “Boat Club gate”.">
          <Input
            {...fieldA11y("locationName", errors.locationName)}
            value={form.location.name}
            maxLength={120}
            onChange={(e) => setLocation({ name: e.target.value })}
            placeholder="Lakeside park, main gate"
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="area" label="Area or neighbourhood" optional>
            <Input id="area" value={form.location.area} maxLength={80} onChange={(e) => setLocation({ area: e.target.value })} placeholder="e.g. Halasuru" />
          </Field>
          <Field id="city" label="City" error={errors.city}>
            <Input {...fieldA11y("city", errors.city)} value={form.location.city} maxLength={60} onChange={(e) => setLocation({ city: e.target.value })} placeholder="e.g. Bengaluru" />
          </Field>
        </div>
      </FormSection>
    </div>
  );
}

function CoverUpload({ value, onChange, category }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);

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

  const dropHandlers = {
    onDragOver: (e) => {
      e.preventDefault();
      setDragging(true);
    },
    onDragLeave: () => setDragging(false),
    onDrop: (e) => {
      e.preventDefault();
      setDragging(false);
      onFile(e.dataTransfer.files?.[0]);
    },
  };

  return (
    <div>
      {value ? (
        <MissionCover category={category ?? "volunteer"} imageUrl={value.url} className="aspect-[16/7] rounded-2xl border">
          <div className="absolute right-3 bottom-3 flex gap-2">
            <Button type="button" size="sm" variant="outline" className="bg-background/90 backdrop-blur" onClick={() => inputRef.current?.click()} disabled={uploading}>
              <ImagePlus /> Change
            </Button>
            <Button type="button" size="sm" variant="outline" className="bg-background/90 backdrop-blur" onClick={() => onChange(null)} disabled={uploading}>
              <Trash2 /> Remove
            </Button>
          </div>
          {uploading && <UploadingOverlay />}
        </MissionCover>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          {...dropHandlers}
          className={cn(
            "relative flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-9 text-center transition-colors",
            dragging ? "border-primary bg-primary-soft/60" : "border-input hover:border-primary/50 hover:bg-muted/40"
          )}
        >
          <span className="flex size-11 items-center justify-center rounded-full bg-primary-soft text-primary">
            <ImageUp className="size-5" />
          </span>
          <span className="font-semibold">
            <span className="text-primary">Upload a photo</span> or drag it here
          </span>
          <span className="text-xs text-muted-foreground">JPG, PNG or WebP, up to 5 MB</span>
          {uploading && <UploadingOverlay />}
        </button>
      )}
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} aria-label="Cover photo" />
    </div>
  );
}

function UploadingOverlay() {
  return (
    <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-background/70 backdrop-blur-sm" role="status" aria-label="Uploading">
      <Loader2 className="size-7 animate-spin text-primary" />
    </div>
  );
}

function StepDetails({ form, set, errors }) {
  const setStudy = (patch) => set({ study: { ...form.study, ...patch } });
  return (
    <div className="space-y-5">
      <FormSection icon={Users} title="Group size" description="How many people, including you? You count as the first spot.">
        <Field id="spotsTotal" error={errors.spotsTotal}>
          <NumberStepper id="spotsTotal" label="spots" value={form.spotsTotal} min={2} max={500} presets={[4, 10, 20, 50]} onChange={(v) => set({ spotsTotal: v })} />
        </Field>
      </FormSection>

      {form.category === "study" && (
        <FormSection icon={GraduationCap} title="Study details" description="Helps the right people find your session.">
          <Field id="subject" label="Subject" error={errors.subject}>
            <Input {...fieldA11y("subject", errors.subject)} value={form.study.subject} maxLength={80} onChange={(e) => setStudy({ subject: e.target.value })} placeholder="Data Structures & Algorithms" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="exam" label="Exam" optional>
              <Input id="exam" value={form.study.exam} maxLength={80} onChange={(e) => setStudy({ exam: e.target.value })} placeholder="GATE, NEET PG, placements…" />
            </Field>
            <Field id="level" label="Level">
              <SegmentedControl name="Level" options={LEVELS} value={form.study.level} onChange={(v) => setStudy({ level: v })} />
            </Field>
          </div>
        </FormSection>
      )}

      <FormSection icon={Backpack} title="What to bring and tags" description="Both are optional, but they help people decide and find you.">
        <Field id="requirements" label="What should people bring?" counter={`${form.requirements.length}/10`}>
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

        <Field id="tags" label="Tags" counter={`${form.tags.length}/8`}>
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
      </FormSection>

      <FormSection icon={ImagePlus} title="Cover photo" description="Optional. Without one, the category illustration is used.">
        <CoverUpload value={form.coverImage} onChange={(coverImage) => set({ coverImage })} category={form.category} />
      </FormSection>

      <Toggle
        id="urgent"
        icon={Siren}
        checked={form.urgent}
        onChange={(urgent) => set({ urgent })}
        label="Mark as urgent"
        description="Urgent missions are shown first. Use it only when help is needed soon."
      />
    </div>
  );
}

function ReviewRow({ icon: Icon, label, children, onEdit }) {
  return (
    <div className="flex items-start gap-4 px-5 py-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
        <Icon className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{label}</p>
        <div className="mt-0.5">{children}</div>
      </div>
      <Button type="button" variant="ghost" size="sm" onClick={onEdit} className="-mr-2 shrink-0 text-primary">
        <Pencil /> Edit
      </Button>
    </div>
  );
}

function StepReview({ form, goTo }) {
  const start = startsAtOf(form);
  const extras = [
    form.urgent && "Marked urgent",
    form.coverImage && "Cover photo added",
    form.category === "study" && form.study.subject && `${form.study.subject} · ${form.study.level}`,
  ].filter(Boolean);

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-3xl border bg-card">
        {/* On wide screens the live preview beside the form already shows the cover. */}
        <MissionCover category={form.category} imageUrl={form.coverImage?.url} className="aspect-[16/7] rounded-none xl:hidden">
          <div className="absolute top-3 left-3 flex gap-1.5">
            <CategoryBadge category={form.category} className="bg-white/90 backdrop-blur dark:bg-background/80" />
            {form.urgent && (
              <span className="inline-flex items-center gap-1 rounded-full bg-destructive px-2.5 py-1 text-xs font-semibold text-white">
                <Siren className="size-3.5" /> Urgent
              </span>
            )}
          </div>
        </MissionCover>
        <div className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-xl font-bold text-balance">{form.title}</h2>
            <Button type="button" variant="ghost" size="sm" onClick={() => goTo(0)} className="-mt-1 -mr-2 shrink-0 text-primary">
              <Pencil /> Edit
            </Button>
          </div>
          {form.description ? (
            <p className="mt-2 line-clamp-4 text-[15px] whitespace-pre-line text-muted-foreground">{form.description}</p>
          ) : (
            <p className="mt-2 text-[15px] text-muted-foreground italic">No description</p>
          )}
        </div>
      </div>

      <div className="divide-y rounded-3xl border bg-card">
        <ReviewRow icon={CalendarDays} label="When" onEdit={() => goTo(1)}>
          <p className="font-semibold">{start ? formatMissionDate(start.toISOString()) : "—"}</p>
          <p className="text-sm text-muted-foreground">Takes about {formatDuration(form.durationHours)}</p>
        </ReviewRow>
        <ReviewRow icon={MapPin} label="Where" onEdit={() => goTo(1)}>
          <p className="font-semibold">{form.location.name}</p>
          <p className="text-sm text-muted-foreground">{[form.location.area, form.location.city].filter(Boolean).join(", ")}</p>
        </ReviewRow>
        <ReviewRow icon={Users} label="Group" onEdit={() => goTo(2)}>
          <p className="font-semibold">
            {form.spotsTotal} people <span className="font-normal text-muted-foreground">including you</span>
          </p>
          {extras.length > 0 && <p className="text-sm text-muted-foreground">{extras.join(" · ")}</p>}
        </ReviewRow>
        {(form.requirements.length > 0 || form.tags.length > 0) && (
          <ReviewRow icon={Backpack} label="Bring and tags" onEdit={() => goTo(2)}>
            {form.requirements.length > 0 && <p className="text-[15px]">{form.requirements.join(", ")}</p>}
            {form.tags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {form.tags.map((t) => (
                  <span key={t} className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                    #{t}
                  </span>
                ))}
              </div>
            )}
          </ReviewRow>
        )}
      </div>

      <p className="flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary-soft/50 p-4 text-sm text-foreground/80">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" />
        By publishing you agree to meet in a safe, public place and to be there on time. People who join can message the group chat right away.
      </p>
    </div>
  );
}

/* ───────────────────────────── live preview ───────────────────────────── */

const TIPS = {
  what: "Specific titles get more joins: “Saturday lake cleanup” beats “Cleanup”.",
  when: "Pick a landmark people can spot, like a gate or a café entrance.",
  details: "A photo and a clear list of what to bring make a mission feel more trustworthy.",
  review: "After publishing, share the link. Missions fill faster when friends join first.",
};

/** How the mission will look in the Explore list, updated as the host types. */
function LivePreview({ form, stepId }) {
  const start = startsAtOf(form);
  const place = [form.location.name, form.location.area].filter((v) => v?.trim()).join(", ");
  return (
    <div className="space-y-4">
      <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        <Eye className="size-3.5" /> Live preview
      </p>
      <div className="overflow-hidden rounded-3xl border bg-card shadow-card">
        <MissionCover category={form.category ?? "volunteer"} imageUrl={form.coverImage?.url} className={cn("aspect-[4/3] rounded-none", !form.category && "grayscale")}>
          <div className="absolute top-3 left-3 flex gap-1.5">
            {form.category && <CategoryBadge category={form.category} className="bg-white/90 backdrop-blur dark:bg-background/80" />}
            {form.urgent && (
              <span className="inline-flex items-center gap-1 rounded-full bg-destructive px-2.5 py-1 text-xs font-semibold text-white">
                <Siren className="size-3.5" /> Urgent
              </span>
            )}
          </div>
        </MissionCover>
        <div className="space-y-1 p-4">
          <p className="text-sm font-semibold text-primary">{start ? formatMissionDate(start.toISOString()) : "Pick a date"}</p>
          <p className={cn("leading-snug font-bold", !form.title.trim() && "text-muted-foreground/60")}>{form.title.trim() || "Your mission title"}</p>
          <p className="flex items-center gap-1 truncate text-sm text-muted-foreground">
            <MapPin className="size-3.5 shrink-0" />
            <span className="truncate">{place || "Meeting point"}</span>
          </p>
          <p className="pt-2 text-xs text-muted-foreground">
            1 going · <span className="font-semibold text-foreground">{Math.max(form.spotsTotal - 1, 0)} spots left</span>
          </p>
        </div>
      </div>
      <p className="flex items-start gap-2.5 rounded-2xl bg-muted/60 p-4 text-sm text-muted-foreground">
        <Lightbulb className="mt-0.5 size-4 shrink-0 text-warning" />
        {TIPS[stepId]}
      </p>
    </div>
  );
}

/* ───────────────────────────── stepper ───────────────────────────── */

function Stepper({ step, onGo }) {
  return (
    <ol className="flex items-center" aria-label="Progress">
      {STEPS.map((s, i) => {
        const done = i < step;
        const current = i === step;
        return (
          <li key={s.id} className="flex flex-1 items-center last:flex-none">
            <button
              type="button"
              disabled={i > step}
              onClick={() => done && onGo(i)}
              aria-current={current ? "step" : undefined}
              aria-label={`Step ${i + 1}: ${s.short}${done ? " (done)" : ""}`}
              className="group flex items-center gap-2.5 rounded-full disabled:cursor-default"
            >
              <span
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold transition-all",
                  done && "border-primary bg-primary text-primary-foreground group-hover:opacity-85",
                  current && "border-primary bg-primary-soft text-primary ring-4 ring-primary/10",
                  !done && !current && "border-border text-muted-foreground"
                )}
              >
                {done ? <Check className="size-4" strokeWidth={3} /> : i + 1}
              </span>
              <span
                className={cn(
                  "hidden text-sm font-semibold whitespace-nowrap md:block",
                  current ? "text-foreground" : done ? "text-foreground/80 group-hover:text-primary" : "text-muted-foreground"
                )}
              >
                {s.short}
              </span>
            </button>
            {i < STEPS.length - 1 && (
              <span aria-hidden className="mx-2 h-0.5 flex-1 overflow-hidden rounded-full bg-border sm:mx-3">
                <span className={cn("block h-full bg-primary transition-all duration-500", done ? "w-full" : "w-0")} />
              </span>
            )}
          </li>
        );
      })}
    </ol>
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
    <div className="mx-auto max-w-6xl px-4 pt-4 pb-40 sm:px-6 lg:px-10 lg:pt-8 lg:pb-0">
      {/* Top bar */}
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" asChild aria-label="Close" className="-ml-2">
          <Link to={editing ? `/missions/${missionId}` : "/home"}>
            <X className="size-5" />
          </Link>
        </Button>
        <p className="font-semibold">{editing ? "Edit mission" : "New mission"}</p>
        <p className="ml-auto text-sm font-medium text-muted-foreground tabular-nums">
          Step {step + 1} of {STEPS.length}
        </p>
      </div>

      <div className="mt-5 grid gap-10 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <Stepper step={step} onGo={setStep} />

          <header className="mt-8">
            <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-bold tracking-tight outline-none sm:text-3xl">
              {current.title}
            </h1>
            <p className="mt-1.5 text-[15px] text-muted-foreground">{current.subtitle}</p>
          </header>

          <form
            className="mt-6"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              isLast ? submit() : next();
            }}
          >
            <div key={current.id} className="duration-300 animate-in fade-in-0 slide-in-from-bottom-2">
              {current.id === "what" && <StepWhat form={form} set={set} errors={errors} />}
              {current.id === "when" && <StepWhen form={form} set={set} errors={errors} center={center} />}
              {current.id === "details" && <StepDetails form={form} set={set} errors={errors} />}
              {current.id === "review" && <StepReview form={form} goTo={setStep} />}
            </div>

            {/* Footer: fixed above the tab bar on mobile, sticky at the bottom on desktop */}
            <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-[450] border-t bg-background/95 px-4 py-3 backdrop-blur-md lg:sticky lg:bottom-0 lg:mt-8 lg:px-0 lg:py-4">
              <div className="flex items-center justify-between gap-3">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setStep((s) => s - 1)}
                  disabled={step === 0 || saving}
                  className={cn(step === 0 && "invisible")}
                >
                  <ArrowLeft /> Back
                </Button>
                <p className="hidden text-sm text-muted-foreground lg:block">
                  {isLast ? "Everything look right?" : `Next: ${STEPS[step + 1].short}`}
                </p>
                <Button type="submit" size="lg" disabled={saving} className="min-w-36">
                  {saving ? (
                    <>
                      <Loader2 className="animate-spin" /> {editing ? "Saving…" : "Publishing…"}
                    </>
                  ) : isLast ? (
                    <>
                      <Check /> {editing ? "Save changes" : "Publish mission"}
                    </>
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

        {/* Live preview (wide screens) */}
        <aside className="hidden xl:block">
          <div className="sticky top-8 pt-14">
            <LivePreview form={form} stepId={current.id} />
          </div>
        </aside>
      </div>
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
