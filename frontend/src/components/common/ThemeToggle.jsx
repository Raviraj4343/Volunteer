import { Monitor, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

const OPTIONS = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

/**
 * Three-way segmented switch (Light · Dark · System) with a sliding thumb.
 * Used in the desktop sidebar, where there's room to show all three at once.
 */
export function ThemeSegmented({ className }) {
  const { theme, setTheme } = useTheme();
  const index = OPTIONS.findIndex((o) => o.value === theme);

  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      className={cn("relative grid grid-cols-3 rounded-full border bg-muted p-1", className)}
    >
      {/* Sliding thumb behind the selected option */}
      <span
        aria-hidden
        data-theme-motion
        className="absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-full bg-background shadow-card ring-1 ring-border/60 transition-transform duration-300 ease-out dark:bg-accent"
        style={{ transform: `translateX(${index * 100}%)` }}
      />
      {OPTIONS.map(({ value, label, icon: Icon }) => {
        const selected = value === theme;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={selected}
            title={label}
            onClick={() => setTheme(value)}
            className={cn(
              "relative z-10 flex h-8 items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              selected ? "text-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon className="size-3.5" />
            {label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * One-tap sun / moon button for compact headers (mobile home, landing page, sign-in).
 * Flips between light and dark; "System" lives in the sidebar and the profile page.
 * Deliberately no dropdown here: the landing page is in the main bundle, and a menu
 * library would add ~130 kB to every first visit.
 */
export function ThemeMenuButton({ className }) {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  return (
    <Button
      variant="ghost"
      size="icon"
      className={cn("relative", className)}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Light mode" : "Dark mode"}
    >
      {/* Both icons are rendered and cross-fade/rotate, so the switch feels smooth. */}
      <Sun
        data-theme-motion
        className={cn(
          "size-5 transition-all duration-300",
          isDark ? "scale-0 -rotate-90 opacity-0" : "scale-100 rotate-0 opacity-100"
        )}
      />
      <Moon
        data-theme-motion
        className={cn(
          "absolute size-5 transition-all duration-300",
          isDark ? "scale-100 rotate-0 opacity-100" : "scale-0 rotate-90 opacity-0"
        )}
      />
    </Button>
  );
}
