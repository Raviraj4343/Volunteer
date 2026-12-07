import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { ArrowRight, Check, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/common/Logo";
import { ThemeMenuButton } from "@/components/common/ThemeToggle";
import { CATEGORIES } from "@/config/categories";
import { cn } from "@/lib/utils";

// A single, calm screen: header, hero and a slim footer. "How it works", "Features" and
// "Safety" open in one tabbed pop-up instead of long sections (and #how-it-works,
// #features, #safety links open it on that tab).
//
// Everything here describes what the app actually does: no invented user counts,
// cities or testimonials. The product preview is clearly sample content, drawn in code
// (no screenshots to go stale), and follows the light/dark theme.

const INFO_LINKS = [
  { id: "how-it-works", label: "How it works" },
  { id: "features", label: "Features" },
  { id: "safety", label: "Safety" },
];
const INFO_IDS = INFO_LINKS.map((l) => l.id);

// The pop-up is downloaded on demand; hovering a link starts the download early.
const loadInfoDialog = () => import("./LandingInfoDialog");
const LandingInfoDialog = lazy(loadInfoDialog);

const SAMPLE_MISSIONS = [
  { category: "volunteer", title: "Lakeside cleanup", meta: "Sat · 7:00 AM · 1.2 km", note: "11 spots left" },
  { category: "study", title: "DSA study group: graphs & DP", meta: "Tomorrow · 6:30 PM · 700 m", note: "2 spots left" },
  { category: "help", title: "Groceries for an elderly neighbour", meta: "Today · 5:00 PM · 400 m", note: "Urgent", urgent: true },
];

/** Opens the info pop-up on a tab, and keeps the URL hash in sync (#safety etc.). */
function useInfoDialog() {
  const fromHash = () => {
    const id = window.location.hash.slice(1);
    return INFO_IDS.includes(id) ? id : null;
  };
  const [tab, setTab] = useState(() => fromHash() ?? INFO_IDS[0]);
  const [open, setOpen] = useState(() => fromHash() !== null);
  // Once opened, keep the dialog mounted so it can play its closing animation.
  const [mounted, setMounted] = useState(open);

  const syncHash = (id) => {
    const url = id ? `#${id}` : window.location.pathname + window.location.search;
    window.history.replaceState(window.history.state, "", url);
  };

  const show = useCallback((id) => {
    setTab(id);
    setOpen(true);
    setMounted(true);
    syncHash(id);
  }, []);

  const changeTab = useCallback((id) => {
    setTab(id);
    syncHash(id);
  }, []);

  const onOpenChange = useCallback((next) => {
    setOpen(next);
    if (!next) syncHash(null);
  }, []);

  // Back/forward or a pasted link that changes only the hash.
  useEffect(() => {
    const onHash = () => {
      const id = fromHash();
      if (id) {
        setTab(id);
        setOpen(true);
        setMounted(true);
      }
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  return { open, mounted, tab, show, changeTab, onOpenChange };
}

function InfoLink({ id, label, onOpen, className }) {
  return (
    <a
      href={`#${id}`}
      onClick={(e) => {
        e.preventDefault();
        onOpen(id);
      }}
      onPointerEnter={loadInfoDialog}
      onFocus={loadInfoDialog}
      className={className}
    >
      {label}
    </a>
  );
}

function Header({ onOpenInfo }) {
  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/" aria-label="Volunteer home">
          <Logo />
        </Link>
        <nav aria-label="About Volunteer" className="hidden items-center gap-1 md:flex">
          {INFO_LINKS.map(({ id, label }) => (
            <InfoLink
              key={id}
              id={id}
              label={label}
              onOpen={onOpenInfo}
              className="rounded-full px-3.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            />
          ))}
        </nav>
        <div className="flex items-center gap-1 sm:gap-2">
          <ThemeMenuButton />
          <Button asChild variant="ghost">
            <Link to="/sign-in">Sign in</Link>
          </Button>
          <Button asChild className="hidden sm:inline-flex">
            <Link to="/sign-up">Get started</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}

/** An abstract neighbourhood map: streets, a lake, a park, mission pins and "you". */
function MiniMap() {
  const pins = [
    { x: 92, y: 58, category: "volunteer" },
    { x: 268, y: 44, category: "study" },
    { x: 352, y: 112, category: "help" },
    { x: 176, y: 124, category: "event" },
  ];
  return (
    <svg viewBox="0 0 460 168" preserveAspectRatio="xMidYMid slice" className="block h-40 w-full" aria-hidden>
      <rect width="460" height="168" className="fill-muted" />
      <path d="M-10 128 C 40 96, 90 150, 140 122 S 210 150, 236 168 L -10 168 Z" className="fill-cat-study-soft" />
      <rect x="300" y="-8" width="120" height="66" rx="18" className="fill-cat-volunteer-soft" />
      <g className="stroke-background" strokeLinecap="round" fill="none">
        <path d="M-10 84 H 470" strokeWidth="11" />
        <path d="M212 -10 V 178" strokeWidth="11" />
        <path d="M40 -10 C 70 40, 120 60, 212 84" strokeWidth="6" />
        <path d="M212 84 C 280 100, 330 140, 470 150" strokeWidth="6" />
        <path d="M330 -10 V 84" strokeWidth="4" />
      </g>
      {pins.map(({ x, y, category }) => (
        <g key={category} transform={`translate(${x} ${y})`}>
          <circle r="13" style={{ fill: CATEGORIES[category].color }} className="stroke-card" strokeWidth="3" />
          <circle r="4" className="fill-card" />
        </g>
      ))}
      <g transform="translate(222 92)">
        <circle
          r="16"
          className="animate-ping fill-primary/25 motion-reduce:animate-none"
          style={{ transformBox: "fill-box", transformOrigin: "center", animationDuration: "2.4s" }}
        />
        <circle r="7" className="fill-primary stroke-card" strokeWidth="3" />
      </g>
    </svg>
  );
}

/** A small, framed "app window" built from real UI pieces, showing sample missions. */
function ProductPreview() {
  return (
    <div className="relative mx-auto w-full max-w-[460px]" aria-hidden>
      <div className="absolute -inset-6 -z-10 rounded-[3rem] bg-primary/10 blur-3xl" />

      <div className="overflow-hidden rounded-[1.75rem] border bg-card shadow-float">
        <div className="flex items-center gap-3 border-b px-4 py-3">
          <div className="flex gap-1.5">
            <span className="size-2.5 rounded-full bg-border" />
            <span className="size-2.5 rounded-full bg-border" />
            <span className="size-2.5 rounded-full bg-border" />
          </div>
          <div className="flex h-8 flex-1 items-center gap-2 rounded-full bg-muted px-3 text-xs text-muted-foreground">
            <Search className="size-3.5" /> Search missions near you
          </div>
        </div>

        <MiniMap />

        <ul className="divide-y">
          {SAMPLE_MISSIONS.map((m) => {
            const cat = CATEGORIES[m.category];
            const Icon = cat.icon;
            return (
              <li key={m.title} className="flex items-center gap-3 px-4 py-3.5">
                <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl", cat.className)}>
                  <Icon className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{m.title}</p>
                  <p className="truncate text-xs text-muted-foreground">{m.meta}</p>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold",
                    m.urgent ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground"
                  )}
                >
                  {m.note}
                </span>
              </li>
            );
          })}
        </ul>
        <div className="flex justify-end border-t bg-muted/40 px-4 py-3 text-xs font-medium text-muted-foreground">
          Sorted by distance
        </div>
      </div>

      <div className="absolute -bottom-7 -left-6 hidden items-center gap-3 rounded-2xl border bg-popover px-4 py-3 shadow-float sm:flex">
        <span className="flex size-9 items-center justify-center rounded-full bg-primary-soft text-primary">
          <Check className="size-4.5" strokeWidth={3} />
        </span>
        <div>
          <p className="text-sm font-semibold">You're in!</p>
          <p className="text-xs text-muted-foreground">The group chat is open</p>
        </div>
      </div>
    </div>
  );
}

function Hero() {
  return (
    <section>
      <div className="mx-auto grid max-w-6xl items-center gap-16 px-4 pt-12 pb-20 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:py-16">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border bg-background/70 px-3 py-1 text-xs font-semibold text-muted-foreground backdrop-blur">
            <span className="size-1.5 rounded-full bg-primary" />
            Study groups · Cleanups · Events · Helping hands
          </p>
          <h1 className="mt-6 text-[2.75rem] leading-[1.04] font-extrabold tracking-[-0.035em] [font-feature-settings:normal] sm:text-6xl lg:text-[3.9rem]">
            Find your people.
            <br />
            <span className="text-primary">Do some good.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-pretty text-muted-foreground">
            Volunteer helps you find people nearby to study with, clean up a park, run a community event or lend a
            neighbour a hand, and makes it easy to actually show up.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" className="h-12 px-7 text-[15px]">
              <Link to="/sign-up">
                Get started, it's free <ArrowRight className="size-4.5" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-12 bg-background/60 px-7 text-[15px]">
              <Link to="/sign-in">Sign in</Link>
            </Button>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
            {["Free to join", "Your number stays private", "Ratings after every mission"].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <Check className="size-4 text-primary" strokeWidth={2.5} />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <ProductPreview />
      </div>
    </section>
  );
}

function Footer({ onOpenInfo }) {
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-4 py-5 text-sm text-muted-foreground sm:flex-row sm:justify-between sm:px-6">
        <p>© {new Date().getFullYear()} Volunteer · Made with care in India</p>
        {/* The only way to the pop-up on phones, where the header links are hidden */}
        <nav aria-label="About Volunteer (footer)" className="flex items-center gap-1">
          {INFO_LINKS.map(({ id, label }) => (
            <InfoLink
              key={id}
              id={id}
              label={label}
              onOpen={onOpenInfo}
              className="rounded-full px-3 py-1.5 font-medium transition-colors hover:bg-muted hover:text-foreground"
            />
          ))}
        </nav>
      </div>
    </footer>
  );
}

export function LandingPage() {
  const info = useInfoDialog();

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <Header onOpenInfo={info.show} />
      {/* The glow and dot grid sit on <main> (not the hero) so they fill the whole
          area between header and footer, with no seam above the centred hero. */}
      <main className="relative isolate flex flex-1 flex-col justify-center overflow-hidden">
        {/* Soft brand glow + a faint dot grid that fades out downwards */}
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 -z-10 h-[720px] bg-[radial-gradient(55%_60%_at_75%_10%,var(--primary-soft),transparent_70%)]"
        />
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[radial-gradient(var(--border)_1px,transparent_1px)] [mask-image:linear-gradient(to_bottom,black_10%,transparent_70%)] [background-size:24px_24px]"
        />

        <Hero />
      </main>
      <Footer onOpenInfo={info.show} />

      {/* Mounted once first opened, then kept so it can animate closed. */}
      {(info.open || info.mounted) && (
        <Suspense fallback={null}>
          <LandingInfoDialog open={info.open} onOpenChange={info.onOpenChange} tab={info.tab} onTabChange={info.changeTab} />
        </Suspense>
      )}
    </div>
  );
}
