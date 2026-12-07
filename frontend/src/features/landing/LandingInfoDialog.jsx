import { Link } from "react-router";
import { ArrowRight, EyeOff, Flag, MessageCircle, Navigation, ShieldCheck, Star, UserX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { CATEGORIES } from "@/config/categories";
import { cn } from "@/lib/utils";

// The landing page's "How it works", "Features" and "Safety" in one pop-up with tabs,
// so the page itself stays a single, calm screen. Loaded on demand (React.lazy in
// LandingPage), so the dialog code isn't part of the first download.

export const INFO_TABS = [
  { id: "how-it-works", label: "How it works" },
  { id: "features", label: "Features" },
  { id: "safety", label: "Safety" },
];

const CONTENT = {
  "how-it-works": {
    title: "From “I should help” to actually being there",
    text: "Three steps, and most people are done in under a minute.",
  },
  features: {
    title: "Built for the part after you click “Join”",
    text: "Volunteer focuses on coordinating, showing up and trusting the people you meet.",
  },
  safety: {
    title: "Meeting new people, with guard rails",
    text: "Sign-in is through Google or a verified email, and these tools are always one tap away.",
  },
};

const STEPS = [
  { title: "Find something nearby", text: "Browse missions as a list or on a map, filtered by category, distance and date." },
  { title: "Join in one tap", text: "See who's going, what to bring and where to meet. The group chat opens straight away." },
  { title: "Show up and check in", text: "Check in at the meeting point. Your hours count toward your impact and badges." },
];

const FEATURES = [
  { icon: MessageCircle, title: "A group chat per mission", text: "Plans, the meeting point and last-minute changes stay in one live chat." },
  { icon: Navigation, title: "Real check-ins", text: "Members check in within 300 m of the meeting point, so logged hours are real." },
  { icon: Star, title: "Reliability you can see", text: "The crew rates each other anonymously after each mission, so profiles show who turns up." },
  { icon: CATEGORIES.study.icon, title: "Study mates", text: "Matched by subject, exam, level and shared free time, with a reason for each match." },
];

const SAFETY = [
  { icon: Flag, text: "Report a mission, a person or a message in two taps." },
  { icon: UserX, text: "Block someone and you disappear from each other's view." },
  { icon: EyeOff, text: "Missions with repeated reports are hidden until they're reviewed." },
  { icon: MessageCircle, text: "Plans happen in the group chat, so nobody needs your phone number." },
];

function IconBadge({ icon: Icon }) {
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
      <Icon className="size-5" />
    </span>
  );
}

function HowItWorks() {
  return (
    <ol className="space-y-1">
      {STEPS.map(({ title, text }, i) => (
        <li key={title} className="relative flex gap-4 pb-5 last:pb-0">
          {/* Line linking the step numbers */}
          {i < STEPS.length - 1 && <span aria-hidden className="absolute top-10 bottom-0 left-5 w-px bg-border" />}
          <span className="relative flex size-10 shrink-0 items-center justify-center rounded-full border bg-background text-sm font-bold text-primary">
            {i + 1}
          </span>
          <div className="pt-1.5">
            <h3 className="font-semibold">{title}</h3>
            <p className="mt-1 text-sm text-pretty text-muted-foreground">{text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function Features() {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {FEATURES.map(({ icon, title, text }) => (
        <li key={title} className="rounded-2xl border bg-background p-4 dark:bg-muted/40">
          <IconBadge icon={icon} />
          <h3 className="mt-3 font-semibold">{title}</h3>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">{text}</p>
        </li>
      ))}
    </ul>
  );
}

function Safety() {
  return (
    <div>
      <ul className="divide-y rounded-2xl border bg-background dark:bg-muted/40">
        {SAFETY.map(({ icon, text }) => (
          <li key={text} className="flex items-center gap-4 p-4">
            <IconBadge icon={icon} />
            <p className="text-sm font-medium">{text}</p>
          </li>
        ))}
      </ul>
      <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
        <ShieldCheck className="size-4 shrink-0 text-primary" />
        Tip: for a first meet-up, pick a public place.
      </p>
    </div>
  );
}

const PANELS = { "how-it-works": HowItWorks, features: Features, safety: Safety };

export default function LandingInfoDialog({ open, onOpenChange, tab, onTabChange }) {
  const Panel = PANELS[tab] ?? HowItWorks;
  const { title, text } = CONTENT[tab] ?? CONTENT["how-it-works"];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 p-0 sm:max-w-xl">
        {/* Tabs */}
        <div className="border-b px-5 pt-5 pb-4 sm:px-6">
          <div role="tablist" aria-label="About Volunteer" className="mr-10 inline-flex rounded-full bg-muted p-1">
            {INFO_TABS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`info-tab-${id}`}
                aria-selected={tab === id}
                aria-controls="info-panel"
                onClick={() => onTabChange(id)}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  tab === id ? "bg-background text-foreground shadow-card dark:bg-accent" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Panel: re-mounted per tab so it fades in */}
        <div
          key={tab}
          id="info-panel"
          role="tabpanel"
          aria-labelledby={`info-tab-${tab}`}
          className="px-5 py-6 duration-300 animate-in fade-in-0 slide-in-from-bottom-1 sm:px-6"
        >
          <DialogTitle className="text-xl text-balance">{title}</DialogTitle>
          <DialogDescription className="mt-1.5 text-[15px]">{text}</DialogDescription>
          <div className="mt-6">
            <Panel />
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-center text-sm text-muted-foreground sm:text-left">Free to join, no phone number needed.</p>
          <Button asChild>
            <Link to="/sign-up">
              Get started <ArrowRight />
            </Link>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
