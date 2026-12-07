import { Link } from "react-router";
import {
  ArrowRight,
  Check,
  EyeOff,
  Flag,
  MessageCircle,
  Navigation,
  Search,
  ShieldCheck,
  Star,
  UserX,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/common/Logo";
import { ThemeMenuButton } from "@/components/common/ThemeToggle";
import { CATEGORIES, CATEGORY_LIST } from "@/config/categories";
import { cn } from "@/lib/utils";

// Everything on this page describes what the app actually does. No invented user counts,
// cities or testimonials: the product preview is clearly sample content, drawn in code
// (no screenshots to go stale), and it follows the light/dark theme.

const NAV_LINKS = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#features", label: "Features" },
  { href: "#safety", label: "Safety" },
];

const SAMPLE_MISSIONS = [
  { category: "volunteer", title: "Lakeside cleanup", meta: "Sat · 7:00 AM · 1.2 km", note: "11 spots left" },
  { category: "study", title: "DSA study group: graphs & DP", meta: "Tomorrow · 6:30 PM · 700 m", note: "2 spots left" },
  { category: "help", title: "Groceries for an elderly neighbour", meta: "Today · 5:00 PM · 400 m", note: "Urgent", urgent: true },
];

const STEPS = [
  {
    title: "Find something nearby",
    text: "Browse missions as a list or on a map, filtered by category, distance and date.",
  },
  {
    title: "Join in one tap",
    text: "See who's going, what to bring and where to meet. The group chat opens straight away.",
  },
  {
    title: "Show up and check in",
    text: "Check in at the meeting point. Your hours count toward your impact and badges.",
  },
];

const SAFETY = [
  { icon: Flag, text: "Report a mission, a person or a message in two taps." },
  { icon: UserX, text: "Block someone and you disappear from each other's view." },
  { icon: EyeOff, text: "Missions with repeated reports are hidden until they're reviewed." },
  { icon: MessageCircle, text: "Plans happen in the app's group chat, so nobody needs your phone number." },
];

/* ----------------------------------------------------------------------------- */

function SectionHeading({ eyebrow, title, text, className }) {
  return (
    <div className={cn("max-w-2xl", className)}>
      <p className="text-sm font-semibold text-primary">{eyebrow}</p>
      <h2 className="mt-2 text-3xl font-bold text-balance sm:text-4xl">{title}</h2>
      {text && <p className="mt-4 text-lg text-pretty text-muted-foreground">{text}</p>}
    </div>
  );
}

function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/" aria-label="Volunteer home">
          <Logo />
        </Link>
        <nav aria-label="Sections" className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map(({ href, label }) => (
            <a
              key={href}
              href={href}
              className="rounded-full px-3.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {label}
            </a>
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
    <section className="relative isolate overflow-hidden">
      {/* Soft brand glow + a faint dot grid that fades out downwards */}
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 -z-10 h-[720px] bg-[radial-gradient(55%_60%_at_75%_10%,var(--primary-soft),transparent_70%)]"
      />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[radial-gradient(var(--border)_1px,transparent_1px)] [mask-image:linear-gradient(to_bottom,black_10%,transparent_70%)] [background-size:24px_24px]"
      />

      <div className="mx-auto grid max-w-6xl items-center gap-16 px-4 pt-14 pb-24 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:pt-24 lg:pb-32">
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

function Categories() {
  return (
    <section className="border-y bg-muted/40 py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading
          eyebrow="What you can do"
          title="Four ways to show up"
          text="Big or small, every mission starts with someone nearby who could use a few more people."
        />
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CATEGORY_LIST.map(({ id, label, description, icon: Icon, className }) => (
            <div
              key={id}
              className="group rounded-3xl border bg-card p-6 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-card"
            >
              <div
                className={cn(
                  "flex size-12 items-center justify-center rounded-2xl transition-transform duration-300 group-hover:scale-105",
                  className
                )}
              >
                <Icon className="size-6" />
              </div>
              <h3 className="mt-6 text-lg font-bold">{label}</h3>
              <p className="mt-1.5 text-[15px] text-muted-foreground">{description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-24 sm:px-6">
      <SectionHeading eyebrow="How it works" title="From “I should help” to actually being there" />
      <ol className="relative mt-14 grid gap-10 md:grid-cols-3 md:gap-8">
        {/* Connecting line behind the step numbers (desktop) */}
        <div aria-hidden className="absolute top-5 right-[16%] left-[16%] hidden h-px bg-border md:block" />
        {STEPS.map(({ title, text }, i) => (
          <li key={title} className="relative md:text-center">
            <span className="relative flex size-10 items-center justify-center rounded-full border bg-background text-sm font-bold text-primary shadow-card md:mx-auto">
              {i + 1}
            </span>
            <h3 className="mt-5 text-lg font-bold">{title}</h3>
            <p className="mt-2 text-[15px] text-pretty text-muted-foreground md:mx-auto md:max-w-xs">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function FeatureTile({ icon: Icon, title, text, className, children }) {
  return (
    <div className={cn("flex flex-col overflow-hidden rounded-3xl border bg-card", className)}>
      <div className="p-7 pb-0">
        <span className="flex size-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <Icon className="size-5" />
        </span>
        <h3 className="mt-5 text-lg font-bold">{title}</h3>
        <p className="mt-1.5 max-w-md text-[15px] text-pretty text-muted-foreground">{text}</p>
      </div>
      <div className="mt-auto p-7 pt-6">{children}</div>
    </div>
  );
}

function Features() {
  return (
    <section id="features" className="scroll-mt-20 border-y bg-muted/40 py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading
          eyebrow="Features"
          title="Built for the part after you click “Join”"
          text="Finding something to do is easy. Volunteer focuses on coordinating, showing up and trusting the people you meet."
        />

        <div className="mt-12 grid gap-4 md:grid-cols-3">
          <FeatureTile
            icon={MessageCircle}
            title="A group chat for every mission"
            text="Everyone who joins lands in the same live chat, so the plan, the meeting point and last-minute changes stay in one place."
            className="md:col-span-2"
          >
            <div className="space-y-2.5" aria-hidden>
              <div className="w-fit max-w-[80%] rounded-2xl rounded-bl-md bg-muted px-4 py-2.5 text-sm">
                Meeting at the main gate. Gloves and bags are sorted!
              </div>
              <div className="ml-auto w-fit max-w-[80%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-sm text-primary-foreground">
                Great, I'll bring water for everyone.
              </div>
              <div className="flex w-fit items-center gap-1 rounded-2xl rounded-bl-md bg-muted px-4 py-3">
                {[0, 150, 300].map((delay) => (
                  <span
                    key={delay}
                    className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60 motion-reduce:animate-none"
                    style={{ animationDelay: `${delay}ms` }}
                  />
                ))}
              </div>
            </div>
          </FeatureTile>

          <FeatureTile
            icon={Navigation}
            title="Check-in that means something"
            text="Members check in within 300 m of the meeting point, so the hours on a profile are hours someone was really there."
          >
            <div className="flex items-center gap-3 rounded-2xl border bg-background p-3" aria-hidden>
              <span className="flex size-9 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Check className="size-4.5" strokeWidth={3} />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold">Checked in</p>
                <p className="truncate text-xs text-muted-foreground">40 m from the meeting point</p>
              </div>
            </div>
          </FeatureTile>

          <FeatureTile
            icon={Star}
            title="Reliability you can see"
            text="After each mission the crew rates each other anonymously, so every profile shows who turns up."
          >
            <div className="flex items-end gap-3" aria-hidden>
              <span className="text-4xl font-extrabold tracking-tight">4.9</span>
              <div className="pb-1.5">
                <div className="flex gap-0.5 text-warning">
                  {Array.from({ length: 5 }, (_, i) => (
                    <Star key={i} className="size-4 fill-current" />
                  ))}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">reliability score</p>
              </div>
            </div>
          </FeatureTile>

          <FeatureTile
            icon={CATEGORIES.study.icon}
            title="Study mates who fit your week"
            text="Get matched by subject, exam, level and the hours you're both free, with a short reason for every match."
            className="md:col-span-2"
          >
            <div className="flex flex-wrap gap-2" aria-hidden>
              {["Data structures", "GATE", "Intermediate", "Weekday evenings", "Within 5 km"].map((chip, i) => (
                <span
                  key={chip}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-sm font-medium",
                    i === 0 ? "border-transparent bg-cat-study-soft text-cat-study" : "bg-background text-muted-foreground"
                  )}
                >
                  {chip}
                </span>
              ))}
            </div>
          </FeatureTile>
        </div>
      </div>
    </section>
  );
}

function Safety() {
  return (
    <section id="safety" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-24 sm:px-6">
      <div className="grid gap-12 md:grid-cols-[1fr_1.1fr] md:items-center">
        <div>
          <SectionHeading
            eyebrow="Safety"
            title="Meeting new people, with guard rails"
            text="You decide who you meet. Sign-in is through Google or a verified email, and these tools are always one tap away."
          />
          <p className="mt-6 flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <ShieldCheck className="size-4.5 text-primary" />
            Tip: for a first meet-up, pick a public place.
          </p>
        </div>
        <ul className="divide-y rounded-3xl border bg-card">
          {SAFETY.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-start gap-4 p-5 sm:p-6">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                <Icon className="size-5" />
              </span>
              <p className="pt-2 text-[15px] font-medium">{text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
      <div className="relative isolate overflow-hidden rounded-[2rem] bg-primary px-6 py-16 text-center text-primary-foreground sm:px-12 dark:border dark:bg-primary-soft dark:text-foreground">
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[radial-gradient(rgb(255_255_255/0.14)_1px,transparent_1px)] [mask-image:radial-gradient(70%_80%_at_50%_0%,black,transparent)] [background-size:22px_22px]"
        />
        <h2 className="text-3xl font-bold text-balance sm:text-4xl">Someone nearby could use a hand.</h2>
        <p className="mx-auto mt-3 max-w-md text-pretty text-primary-foreground/80 dark:text-muted-foreground">
          It's free, and your first mission is a few taps away.
        </p>
        <Button
          asChild
          size="lg"
          className="mt-8 h-12 bg-background px-7 text-[15px] text-foreground hover:bg-background/90 dark:bg-primary dark:text-primary-foreground dark:hover:bg-primary/90"
        >
          <Link to="/sign-up">
            Create your free account <ArrowRight className="size-4.5" />
          </Link>
        </Button>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[2fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm text-muted-foreground">
            Small, local missions: study groups, cleanups, events and helping hands.
          </p>
        </div>
        <nav aria-label="Product">
          <p className="text-sm font-semibold">Product</p>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            {NAV_LINKS.map(({ href, label }) => (
              <li key={href}>
                <a href={href} className="transition-colors hover:text-foreground">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Account">
          <p className="text-sm font-semibold">Account</p>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li>
              <Link to="/sign-in" className="transition-colors hover:text-foreground">
                Sign in
              </Link>
            </li>
            <li>
              <Link to="/sign-up" className="transition-colors hover:text-foreground">
                Create an account
              </Link>
            </li>
          </ul>
        </nav>
      </div>
      <div className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:justify-between sm:px-6">
          <p>© {new Date().getFullYear()} Volunteer</p>
          <p>Made with care in India</p>
        </div>
      </div>
    </footer>
  );
}

export function LandingPage() {
  return (
    <div className="min-h-dvh overflow-x-clip">
      <Header />
      <main>
        <Hero />
        <Categories />
        <HowItWorks />
        <Features />
        <Safety />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
