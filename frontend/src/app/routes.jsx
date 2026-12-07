import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router";
import { AppLayout } from "@/components/layout/AppLayout";
import { FullScreenLoader } from "@/components/common/FullScreenLoader";
import { ProtectedRoute, PublicOnlyRoute } from "@/features/auth/RouteGuards";
import { LandingPage } from "@/features/landing/LandingPage";
import { NotFoundPage } from "@/pages/NotFoundPage";

// Every app screen is its own chunk, downloaded the first time it's opened.
// The landing page stays in the main bundle so first-time visitors see it instantly.
// (React.lazy needs a default export, so map the named export onto `default`.)
const page = (load, name) => lazy(() => load().then((m) => ({ default: m[name] })));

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
