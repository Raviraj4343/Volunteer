import { Link } from "react-router";
import { ClerkFailed, ClerkLoading, SignIn, SignUp } from "@clerk/react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/common/Logo";
import { ThemeMenuButton } from "@/components/common/ThemeToggle";

function AuthShell({ title, subtitle, children }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-primary p-12 text-primary-foreground lg:flex lg:flex-col lg:justify-between dark:border-r dark:bg-primary-soft dark:text-foreground">
        <Link to="/" aria-label="Volunteer home">
          <Logo inverted />
        </Link>
        <div className="max-w-md">
          <p className="text-4xl font-bold leading-tight">“We cleaned 2 tonnes of plastic from Ulsoor Lake with 40 strangers. Now they’re friends.”</p>
          <p className="mt-6 font-medium text-primary-foreground/80 dark:text-muted-foreground">Ananya Iyer · Mission host, Bengaluru</p>
        </div>
        <p className="text-sm text-primary-foreground/70 dark:text-muted-foreground">12,400+ missions completed across 40 cities</p>
        <div aria-hidden className="absolute -right-24 -bottom-24 size-96 rounded-full bg-white/5" />
        <div aria-hidden className="absolute -right-8 top-24 size-40 rounded-full bg-white/5" />
      </aside>

      <main className="relative flex flex-col items-center justify-center px-4 py-10 sm:px-6">
        <ThemeMenuButton className="absolute top-4 right-4" />
        <Link to="/" className="mb-8 lg:hidden" aria-label="Volunteer home">
          <Logo />
        </Link>
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="mt-1 text-muted-foreground">{subtitle}</p>
        </div>
        <div className="flex w-full max-w-[400px] justify-center">
          {/* Clerk's form appears only once Clerk's script has downloaded. Until then show
              the form's outline, so the page never looks empty or broken. */}
          <ClerkLoading>
            <AuthFormSkeleton />
          </ClerkLoading>
          <ClerkFailed>
            <div className="w-full rounded-3xl border p-6 text-center" role="alert">
              <p className="font-semibold">Sign-in couldn't load</p>
              <p className="mt-1 text-sm text-muted-foreground">Check your connection, or turn off an ad blocker for this site.</p>
              <Button className="mt-4" onClick={() => window.location.reload()}>
                Try again
              </Button>
            </div>
          </ClerkFailed>
          {children}
        </div>
      </main>
    </div>
  );
}

function AuthFormSkeleton() {
  return (
    <div className="w-full space-y-4 rounded-3xl p-1 sm:border sm:p-8" role="status" aria-label="Loading sign-in">
      <div className="h-11 animate-pulse rounded-full bg-muted" />
      <div className="flex items-center gap-3 py-1">
        <span className="h-px flex-1 bg-border" />
        <span className="h-3 w-6 animate-pulse rounded bg-muted" />
        <span className="h-px flex-1 bg-border" />
      </div>
      <div className="h-4 w-28 animate-pulse rounded bg-muted" />
      <div className="h-11 animate-pulse rounded-xl bg-muted" />
      <div className="h-11 animate-pulse rounded-full bg-primary/30" />
    </div>
  );
}

export function SignInPage() {
  return (
    <AuthShell title="Welcome back" subtitle="Sign in to find missions near you">
      <SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" />
    </AuthShell>
  );
}

export function SignUpPage() {
  return (
    <AuthShell title="Join Volunteer" subtitle="It takes less than a minute">
      <SignUp routing="path" path="/sign-up" signInUrl="/sign-in" />
    </AuthShell>
  );
}
