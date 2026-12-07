import { useSyncExternalStore } from "react";

// Light / dark / system theme. A tiny external store instead of a React context, so
// any component can read it without a provider, and the inline script in index.html
// (which applies the theme before the first paint) shares the same storage key.
//
//   const { theme, resolvedTheme, setTheme } = useTheme();
//   theme:         "light" | "dark" | "system"  (what the user picked)
//   resolvedTheme: "light" | "dark"             (what's on screen)

export const THEME_STORAGE_KEY = "volunteer.theme";
const THEMES = ["light", "dark", "system"];
// Browser UI colour (Android address bar, iOS status bar) per theme: matches --background.
const THEME_COLORS = { light: "#ffffff", dark: "#0e1110" };

const media = typeof window !== "undefined" ? window.matchMedia("(prefers-color-scheme: dark)") : null;
const listeners = new Set();

function readStored() {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY);
    return THEMES.includes(value) ? value : "system";
  } catch {
    return "system"; // storage blocked (private mode, strict settings)
  }
}

let theme = readStored();

const resolve = (t) => (t === "system" ? (media?.matches ? "dark" : "light") : t);

function apply({ animate = false } = {}) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const resolved = resolve(theme);

  // Switch every colour in the same frame (no staggered fades), then restore transitions.
  if (animate) root.classList.add("theme-switching");
  root.classList.toggle("dark", resolved === "dark");
  root.style.colorScheme = resolved;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLORS[resolved]);
  if (animate) {
    // Reading a layout property forces the new styles to be applied before we remove the class.
    void root.offsetHeight;
    requestAnimationFrame(() => root.classList.remove("theme-switching"));
  }
}

function emit() {
  listeners.forEach((listener) => listener());
}

export function setTheme(next) {
  if (!THEMES.includes(next) || next === theme) return;
  theme = next;
  try {
    if (next === "system") localStorage.removeItem(THEME_STORAGE_KEY);
    else localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    /* not persisted, still applied for this visit */
  }
  apply({ animate: true });
  emit();
}

// Follow the OS when the user picked "system" (e.g. the OS switches to dark at sunset).
media?.addEventListener("change", () => {
  if (theme !== "system") return;
  apply({ animate: true });
  emit();
});

// Another tab changed the theme: follow it.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== THEME_STORAGE_KEY) return;
    theme = readStored();
    apply({ animate: true });
    emit();
  });
}

apply();

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// A string snapshot, so useSyncExternalStore sees a stable value between changes.
const getSnapshot = () => `${theme}:${resolve(theme)}`;

export function useTheme() {
  const [current, resolvedTheme] = useSyncExternalStore(subscribe, getSnapshot, getSnapshot).split(":");
  return { theme: current, resolvedTheme, setTheme };
}
