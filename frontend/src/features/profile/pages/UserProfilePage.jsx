import { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { Ban, Ellipsis, Flag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ErrorState } from "@/components/common/ErrorState";
import { PageHeader } from "@/components/common/PageHeader";
import { ReportDialog } from "@/features/safety/ReportDialog";
import { BlockUserDialog } from "@/features/safety/BlockUserDialog";
import { useMe, useUserProfile } from "../hooks/useProfile";
import { BadgeShelf, ProfileHeader, ProfileSection, RatingsList, StatsGrid } from "../components/ProfileParts";

/** /users/:userId — someone else's public profile. */
export function UserProfilePage() {
  const { userId } = useParams();
  const navigate = useNavigate();
  const { data: me } = useMe();
  const { data: user, isPending, isError, error, refetch } = useUserProfile(userId);
  const [reportOpen, setReportOpen] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);

  if (me && me.id === userId) return <Navigate to="/profile" replace />;

  return (
    <div className="mx-auto max-w-4xl px-4 pt-4 pb-16 sm:px-6 lg:pt-8">
      <PageHeader
        back
        title=""
        action={
          user && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="More options">
                  <Ellipsis className="size-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem variant="destructive" onSelect={() => setReportOpen(true)}>
                  <Flag /> Report {user.name.split(" ")[0]}
                </DropdownMenuItem>
                <DropdownMenuItem variant="destructive" onSelect={() => setBlockOpen(true)}>
                  <Ban /> Block {user.name.split(" ")[0]}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )
        }
      />

      {isPending ? (
        <div className="mt-6 flex items-center gap-5" aria-hidden>
          <Skeleton className="size-24 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-7 w-48" />
            <Skeleton className="h-4 w-32" />
          </div>
        </div>
      ) : isError ? (
        <ErrorState
          error={error}
          title={error?.status === 404 ? "This profile isn't available" : undefined}
          onRetry={error?.status === 404 ? undefined : refetch}
        />
      ) : (
        <>
          <div className="mt-4">
            <ProfileHeader user={user} joinedAt={user.joinedAt} ratingsCount={user.ratingsCount} />
          </div>
          <ProfileSection title="Impact">
            <StatsGrid stats={user.stats} />
          </ProfileSection>
          <ProfileSection title="Badges">
            <BadgeShelf earned={user.badges} />
          </ProfileSection>
          <ProfileSection title="What people said">
            <RatingsList userId={user.id} />
          </ProfileSection>

          <ReportDialog open={reportOpen} onOpenChange={setReportOpen} targetType="user" targetId={user.id} targetName={user.name} />
          <BlockUserDialog open={blockOpen} onOpenChange={setBlockOpen} user={user} onBlocked={() => navigate("/home", { replace: true })} />
        </>
      )}
    </div>
  );
}
