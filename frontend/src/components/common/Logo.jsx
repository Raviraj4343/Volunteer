import { cn } from "@/lib/utils";
import logoUrl from "@/assets/logo.webp";

// Source artwork: backend/src/resources/volunteer.png (cleaned + resized copies live in
// src/assets/logo.webp and public/ icons). On dark/brand backgrounds pass `inverted` so the
// round mark sits on a white disc and the green shirts don't blend into the background.
// Dark mode does the same automatically (the artwork's dark hair vanishes on charcoal).
export function LogoMark({ className, inverted = false }) {
  return (
    <span
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center",
        "dark:rounded-full dark:bg-white dark:p-0.5 dark:ring-1 dark:ring-white/10",
        inverted && "rounded-full bg-white p-0.5",
        className,
      )}
    >
      <img src={logoUrl} alt="" width={256} height={256} draggable={false} className="size-full object-contain" />
    </span>
  );
}

export function Logo({ className, inverted = false }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark inverted={inverted} />
      <span className={cn("text-lg font-extrabold tracking-tight", inverted ? "text-white" : "text-foreground")}>
        Volunteer
      </span>
    </span>
  );
}
