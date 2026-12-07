import { useState } from "react";
import { Check, Minus, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

// Shared form building blocks for the create-mission wizard and the study profile.
// Everything uses theme tokens, so it works in light and dark mode.

/** A titled card that groups related fields ("Date & time", "Meeting point"…). */
export function FormSection({ title, description, icon: Icon, action, children, className }) {
  return (
    <section className={cn("rounded-3xl border bg-card p-5 sm:p-6", className)}>
      <header className="mb-5 flex items-start gap-3">
        {Icon && (
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <Icon className="size-[18px]" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="text-base leading-tight font-bold">{title}</h2>
          {description && <p className="mt-1 text-sm text-pretty text-muted-foreground">{description}</p>}
        </div>
        {action}
      </header>
      <div className="space-y-6">{children}</div>
    </section>
  );
}

/** Label + control + hint/error, with aria wiring done for you. `counter` shows e.g. "3/10" by the label. */
export function Field({ id, label, hint, error, optional, counter, children, className }) {
  return (
    <div className={cn("space-y-2", className)}>
      {label && (
        <div className="flex items-baseline justify-between gap-3">
          <Label htmlFor={id} className="flex items-baseline gap-1.5">
            {label}
            {optional && <span className="text-xs font-normal text-muted-foreground">Optional</span>}
          </Label>
          {counter && <span className="text-xs text-muted-foreground tabular-nums">{counter}</span>}
        </div>
      )}
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-sm font-medium text-destructive" role="alert">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="text-[13px] text-muted-foreground">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

/** Props to spread on an input so screen readers announce its hint/error. */
export const fieldA11y = (id, error) => ({
  id,
  "aria-invalid": Boolean(error) || undefined,
  "aria-describedby": error ? `${id}-error` : `${id}-hint`,
});

/** Pill-shaped radio options that wrap (one choice). */
export function OptionChips({ options, value, onChange, name, className }) {
  return (
    <div role="radiogroup" aria-label={name} className={cn("flex flex-wrap gap-2", className)}>
      {options.map((opt) => {
        const selected = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(opt.value)}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none",
              selected
                ? "border-primary bg-primary-soft text-primary"
                : "bg-background text-foreground/80 hover:border-foreground/20 hover:text-foreground"
            )}
          >
            {selected && <Check className="size-3.5" strokeWidth={3} />}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

/** Equal-width segmented control (one choice). Best for 2–4 short options. */
export function SegmentedControl({ options, value, onChange, name, className }) {
  return (
    <div
      role="radiogroup"
      aria-label={name}
      className={cn("grid auto-cols-fr grid-flow-col gap-1 rounded-xl border bg-muted/60 p-1", className)}
    >
      {options.map((opt) => {
        const selected = value === opt.value;
        const Icon = opt.icon;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(opt.value)}
            className={cn(
              "flex h-9 min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-semibold transition-all focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none",
              selected
                ? "bg-background text-foreground shadow-card dark:bg-accent"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {Icon && <Icon className="size-4 shrink-0" />}
            <span className="truncate">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** − 10 + with optional quick presets. */
export function NumberStepper({ id, value, onChange, min, max, step = 1, label, presets = [] }) {
  const clamp = (n) => Math.min(max, Math.max(min, n));
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="inline-flex items-center rounded-full border bg-background p-1">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-9"
          onClick={() => onChange(clamp(value - step))}
          disabled={value <= min}
          aria-label={`Fewer ${label}`}
        >
          <Minus />
        </Button>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={value}
          onChange={(e) => onChange(e.target.value === "" ? min : clamp(Number(e.target.value)))}
          className="w-14 bg-transparent text-center text-lg font-bold tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-9"
          onClick={() => onChange(clamp(value + step))}
          disabled={value >= max}
          aria-label={`More ${label}`}
        >
          <Plus />
        </Button>
      </div>
      {presets.length > 0 && (
        <div className="flex gap-1.5">
          {presets.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => onChange(n)}
              aria-pressed={value === n}
              className={cn(
                "h-9 min-w-11 rounded-full border px-3 text-sm font-semibold tabular-nums transition-colors",
                value === n ? "border-primary bg-primary-soft text-primary" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {n}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Type + Enter to add an item; × to remove. Used for requirements, tags, subjects. */
export function ListInput({ id, items, onChange, placeholder, max, maxLength, suggestions = [], pill = false }) {
  const [draft, setDraft] = useState("");
  const full = items.length >= max;

  const add = (raw) => {
    const value = raw.trim().slice(0, maxLength);
    if (!value || full) return;
    if (items.some((i) => i.toLowerCase() === value.toLowerCase())) return setDraft("");
    onChange([...items, value]);
    setDraft("");
  };

  const unused = suggestions.filter((s) => !items.some((i) => i.toLowerCase() === s.toLowerCase()));

  return (
    <div className="space-y-3">
      {items.length > 0 && (
        <ul className={cn(pill ? "flex flex-wrap gap-2" : "space-y-2")}>
          {items.map((item) => (
            <li
              key={item}
              className={cn(
                "flex items-center gap-2 duration-200 animate-in fade-in-0 zoom-in-95",
                pill
                  ? "rounded-full bg-primary-soft py-1 pr-1 pl-3 text-sm font-semibold text-primary"
                  : "rounded-xl border bg-background py-1.5 pr-1.5 pl-3 text-[15px]"
              )}
            >
              {!pill && <Check className="size-4 shrink-0 text-primary" strokeWidth={2.5} />}
              <span className="min-w-0 flex-1 truncate">{item}</span>
              <button
                type="button"
                onClick={() => onChange(items.filter((i) => i !== item))}
                className="flex size-7 shrink-0 items-center justify-center rounded-full text-current/70 transition-colors hover:bg-foreground/10 hover:text-current"
                aria-label={`Remove ${item}`}
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {!full && (
        <div className="relative">
          <Input
            id={id}
            value={draft}
            maxLength={maxLength}
            placeholder={placeholder}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || (pill && e.key === ",")) {
                e.preventDefault();
                add(draft);
              }
            }}
            className="pr-24"
          />
          <Button
            type="button"
            size="sm"
            variant={draft.trim() ? "default" : "ghost"}
            onClick={() => add(draft)}
            disabled={!draft.trim()}
            className="absolute top-1/2 right-1.5 h-8 -translate-y-1/2 px-3"
          >
            <Plus /> Add
          </Button>
        </div>
      )}
      {!full && unused.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-0.5 text-xs font-medium text-muted-foreground">Suggestions</span>
          {unused.slice(0, 6).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => add(s)}
              aria-label={`+ ${s}`}
              className="inline-flex items-center gap-1 rounded-full border bg-background px-2.5 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary-soft hover:text-primary"
            >
              <Plus className="size-3" /> {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Accessible on/off switch in a tappable row. */
export function Toggle({ id, checked, onChange, label, description, icon: Icon }) {
  return (
    <label
      htmlFor={id}
      className={cn(
        "flex cursor-pointer items-center gap-4 rounded-2xl border p-4 transition-colors",
        checked ? "border-primary/40 bg-primary-soft/50" : "hover:bg-muted/50"
      )}
    >
      {Icon && (
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors",
            checked ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
          )}
        >
          <Icon className="size-5" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{label}</span>
        {description && <span className="mt-0.5 block text-sm text-muted-foreground">{description}</span>}
      </span>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative h-7 w-12 shrink-0 rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none",
          checked ? "bg-primary" : "bg-input"
        )}
      >
        <span
          className={cn(
            "absolute top-1 left-1 size-5 rounded-full bg-white shadow transition-transform",
            checked && "translate-x-5"
          )}
        />
      </button>
    </label>
  );
}
