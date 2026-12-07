import { lazy, Suspense, useEffect } from "react";
import { Route, Routes } from "react-router";
import { AppLayout } from "@/components/layout/AppLayout";
import { FullScreenLoader } from "@/components/common/FullScreenLoader";
import { ProtectedRoute, PublicOnlyRoute } from "@/features/auth/RouteGuards";
import { LandingPage } from "@/features/landing/LandingPage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { warmUpApi } from "@/services/api/client";

// Every app screen is its own chunk, so the first visit only downloads the landing page.
// The landing page stays in the main bundle so first-time visitors see it instantly.
//
// Two things keep page switches instant anyway:
//  1. preloadPages() downloads every chunk in the background once the app is idle, so
//     by the time someone clicks "Notifications" its code is already there.
//  2. If a chunk can't be fetched because a new version was deployed (old file names are
//     gone), the page reloads once to pick up the new version instead of hanging.
const RELOAD_FLAG = "volunteer.chunk-reload";

async function importWithRecovery(load) {
  try {
    const module = await load();
    sessionStorage.removeItem(RELOAD_FLAG);
    return module;
  } catch (error) {
    // Reload at most once per session, so a real outage can't cause a reload loop.
    if (!sessionStorage.getItem(RELOAD_FLAG)) {
      sessionStorage.setItem(RELOAD_FLAG, "1");
      window.location.reload();
      return new Promise(() => {}); // keep showing the spinner until the reload happens
    }
    throw error;
  }
}

const loaders = new Set();

// React.lazy needs a default export, so map the named export onto `default`.
const page = (load, name) => {
  loaders.add(load);
  return lazy(() => importWithRecovery(load).then((m) => ({ default: m[name] })));
};

/** Downloads every page's code in the background (skipped when the user asked to save data). */
export function preloadPages() {
  if (navigator.connection?.saveData) return;
  const run = () => loaders.forEach((load) => load().catch(() => {}));
  if ("requestIdleCallback" in window) requestIdleCallback(run, { timeout: 4000 });
  else setTimeout(run, 2000);
}

const SignInPage = page(() => import("@/features/auth/AuthPages"), "SignInPage");
const SignUpPage = page(() => import("@/features/auth/AuthPages"), "SignUpPage");
const HomePage = page(() => import("@/features/missions/pages/HomePage"), "HomePage");
const MissionDetailsPage = page(() => import("@/features/missions/pages/MissionDetailsPage"), "MissionDetailsPage");
const MissionFormPage = page(() => import("@/features/create/MissionFormPage"), "MissionFormPage");
const ChatsPage = page(() => import("@/features/chat/pages/ChatsPage"), "ChatsPage");
const NotificationsPage = page(() => import("@/features/notifications/NotificationsPage"), "NotificationsPage");
const MyProfilePage = page(() => import("@/features/profile/pages/MyProfilePage"), "MyProfilePage");
const UserProfilePage = page(() => import("@/features/profile/pages/UserProfilePage"), "UserProfilePage");
const StudyPage = page(() => import("@/features/study/StudyPage"), "StudyPage");

export function AppRoutes() {
  useEffect(() => {
    warmUpApi();
    preloadPages();
  }, []);

  return (
    <Suspense fallback={<FullScreenLoader />}>
      <Routes>
        <Route element={<PublicOnlyRoute />}>
          <Route index element={<LandingPage />} />
        </Route>
        <Route path="/sign-in/*" element={<SignInPage />} />
        <Route path="/sign-up/*" element={<SignUpPage />} />

        <Route element={<ProtectedRoute />}>
          {/* AppLayout has its own <Suspense>, so the sidebar stays put while a page loads. */}
          <Route element={<AppLayout />}>
            <Route path="/home" element={<HomePage />} />
            <Route path="/missions/:missionId" element={<MissionDetailsPage />} />
            <Route path="/missions/:missionId/edit" element={<MissionFormPage />} />
            <Route path="/create" element={<MissionFormPage />} />
            <Route path="/study" element={<StudyPage />} />
            <Route path="/chats" element={<ChatsPage />} />
            <Route path="/chats/:missionId" element={<ChatsPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/profile" element={<MyProfilePage />} />
            <Route path="/users/:userId" element={<UserProfilePage />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
