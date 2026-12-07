import { useNavigate } from "react-router";
import { ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Title row used at the top of app screens. Pass `back` to show a back button. */
export function PageHeader({ title, subtitle, action, back = false, className }) {
  const navigate = useNavigate();
  const goBack = () => (window.history.length > 1 ? navigate(-1) : navigate("/home"));

  return (
    <header className={cn("flex items-center justify-between gap-3", className)}>
      <div className="flex min-w-0 items-center gap-1">
        {back && (
          <Button variant="ghost" size="icon" onClick={goBack} aria-label="Go back" className="-ml-2">
            <ChevronLeft className="size-6" />
          </Button>
        )}
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold tracking-tight sm:text-[28px]">{title}</h1>
          {subtitle && <p className="mt-0.5 text-[15px] text-muted-foreground">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}
