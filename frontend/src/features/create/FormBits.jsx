import { useState } from "react";
import { Minus, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Label + control + hint/error, with aria wiring done for you. */
export function Field({ id, label, hint, error, optional, children, className }) {
  return (
    <div className={cn("space-y-2", className)}>
      {label && (
        <Label htmlFor={id} className="flex items-baseline gap-1.5">
          {label}
          {optional && <span className="text-xs font-normal text-muted-foreground">Optional</span>}
        </Label>
      )}
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-sm font-medium text-destructive" role="alert">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="text-sm text-muted-foreground">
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

/** Big tappable radio-style options (one choice). */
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
              "h-10 rounded-full border px-4 text-sm font-semibold transition-colors",
              selected ? "border-primary bg-primary-soft text-primary" : "hover:bg-muted"
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

/** − 10 + */
export function NumberStepper({ id, value, onChange, min, max, step = 1, label }) {
  const clamp = (n) => Math.min(max, Math.max(min, n));
  return (
    <div className="inline-flex items-center gap-3">
      <Button type="button" variant="outline" size="icon" onClick={() => onChange(clamp(value - step))} disabled={value <= min} aria-label={`Fewer ${label}`}>
        <Minus />
      </Button>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(e.target.value === "" ? min : clamp(Number(e.target.value)))}
        className="w-20 text-center text-lg font-bold [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
      />
      <Button type="button" variant="outline" size="icon" onClick={() => onChange(clamp(value + step))} disabled={value >= max} aria-label={`More ${label}`}>
        <Plus />
      </Button>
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
                "flex items-center gap-2 text-[15px]",
                pill ? "rounded-full bg-primary-soft py-1 pr-1 pl-3 text-sm font-semibold text-primary" : "rounded-xl border px-3 py-2"
              )}
            >
              <span className="min-w-0 flex-1 truncate">{item}</span>
              <button
                type="button"
                onClick={() => onChange(items.filter((i) => i !== item))}
                className="flex size-6 shrink-0 items-center justify-center rounded-full hover:bg-foreground/10"
                aria-label={`Remove ${item}`}
              >
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {!full && (
        <div className="flex gap-2">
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
          />
          <Button type="button" variant="outline" onClick={() => add(draft)} disabled={!draft.trim()}>
            Add
          </Button>
        </div>
      )}
      {!full && unused.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {unused.slice(0, 6).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => add(s)}
              className="rounded-full border border-dashed px-3 py-1 text-xs font-semibold text-muted-foreground hover:border-primary hover:text-primary"
            >
              + {s}
            </button>
          ))}
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        {items.length}/{max}
      </p>
    </div>
  );
}

/** Accessible on/off switch. */
export function Toggle({ id, checked, onChange, label, description }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start justify-between gap-4 rounded-2xl border p-4 hover:bg-muted/50">
      <span>
        <span className="block font-semibold">{label}</span>
        {description && <span className="mt-0.5 block text-sm text-muted-foreground">{description}</span>}
      </span>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn("relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition-colors", checked ? "bg-primary" : "bg-input")}
      >
        <span className={cn("absolute top-1 left-1 size-5 rounded-full bg-white shadow transition-transform", checked && "translate-x-5")} />
      </button>
    </label>
  );
}
