import { Route, Routes } from "react-router";
import { AppLayout } from "@/components/layout/AppLayout";
import { ProtectedRoute, PublicOnlyRoute } from "@/features/auth/RouteGuards";
import { SignInPage, SignUpPage } from "@/features/auth/AuthPages";
import { LandingPage } from "@/features/landing/LandingPage";
import { HomePage } from "@/features/missions/pages/HomePage";
import { MissionDetailsPage } from "@/features/missions/pages/MissionDetailsPage";
import { MissionFormPage } from "@/features/create/MissionFormPage";
import { ChatsPage } from "@/features/chat/pages/ChatsPage";
import { NotificationsPage } from "@/features/notifications/NotificationsPage";
import { MyProfilePage } from "@/features/profile/pages/MyProfilePage";
import { UserProfilePage } from "@/features/profile/pages/UserProfilePage";
import { StudyPage } from "@/features/study/StudyPage";
import { NotFoundPage } from "@/pages/NotFoundPage";

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route index element={<LandingPage />} />
      </Route>
      <Route path="/sign-in/*" element={<SignInPage />} />
      <Route path="/sign-up/*" element={<SignUpPage />} />

      <Route element={<ProtectedRoute />}>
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
  );
}
