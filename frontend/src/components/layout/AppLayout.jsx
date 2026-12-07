import { Suspense } from "react";
import { Outlet } from "react-router";
import { Loader2 } from "lucide-react";
import { BottomNav } from "./BottomNav";
import { Sidebar } from "./Sidebar";
import { ScrollToTop } from "./ScrollToTop";
import { RealtimeBridge } from "@/features/notifications/RealtimeBridge";

export function AppLayout() {
  return (
    <div className="min-h-dvh lg:pl-64">
      <ScrollToTop />
      <RealtimeBridge />
      <Sidebar />
      {/* Bottom padding leaves room for the mobile tab bar */}
      <main className="pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0">
        <Suspense
          fallback={
            <div className="flex min-h-[60dvh] items-center justify-center" role="status" aria-label="Loading">
              <Loader2 className="size-7 animate-spin text-primary" />
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </main>
      <BottomNav />
    </div>
  );
}
