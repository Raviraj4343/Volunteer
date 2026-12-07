import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { missionsApi, getErrorMessage } from "@/services/api";
import { useUserLocation } from "@/hooks/useUserLocation";

export const missionKeys = {
  all: ["missions"],
  list: (filters) => ["missions", "list", filters],
  detail: (id) => ["missions", "detail", id],
  mine: (scope) => ["missions", "mine", scope],
};

export function useMissions(filters) {
  const { lat, lng, ready } = useUserLocation();
  const query = { ...filters, lat, lng };
  return useQuery({
    queryKey: missionKeys.list(query),
    queryFn: () => missionsApi.list(query),
    enabled: ready,
    placeholderData: (previous) => previous, // keep old results while filters change
  });
}

export function useMission(id) {
  const { lat, lng, ready } = useUserLocation();
  return useQuery({
    queryKey: missionKeys.detail(id),
    queryFn: () => missionsApi.get(id, { lat, lng }),
    enabled: Boolean(id) && ready,
  });
}

function useMembershipMutation(action, { successMessage }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => missionsApi[action](id),
    onSuccess: (mission) => {
      // Show the new state straight away, from the server's answer. Waiting for the refetch
      // left a gap where the button said "Join mission" again, so people clicked twice.
      // (Merge: the response has no distance or hasRated, so keep those from the cached copy.)
      queryClient.setQueryData(missionKeys.detail(mission.id), (old) => (old ? { ...old, ...mission } : mission));
      // Refresh lists (Explore, My missions, chats) in the background. The detail page we
      // just updated is skipped, so it doesn't flicker.
      queryClient.invalidateQueries({
        queryKey: missionKeys.all,
        predicate: (q) => !(q.queryKey[1] === "detail" && q.queryKey[2] === mission.id),
      });
      toast.success(successMessage(mission));
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}

export function useJoinMission() {
  return useMembershipMutation("join", {
    successMessage: (m) => `You're in! See you at ${m.location.name.split(",")[0]}.`,
  });
}

export function useLeaveMission() {
  return useMembershipMutation("leave", {
    successMessage: () => "You've left the mission. The host has been notified.",
  });
}

/** Missions I joined or host. scope: "upcoming" | "past". Paginated (load more). */
export function useMyMissions(scope = "upcoming", { enabled = true } = {}) {
  return useInfiniteQuery({
    queryKey: missionKeys.mine(scope),
    queryFn: ({ pageParam }) => missionsApi.mine({ scope, page: pageParam, limit: 20 }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta?.hasMore ? last.meta.page + 1 : undefined),
    enabled,
  });
}

export function useCreateMission() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: missionsApi.create,
    onSuccess: (mission) => {
      queryClient.invalidateQueries({ queryKey: missionKeys.all });
      queryClient.invalidateQueries({ queryKey: ["me"] });
      queryClient.setQueryData(missionKeys.detail(mission.id), (old) => old ?? { ...mission, members: mission.membersPreview });
    },
  });
}

export function useUpdateMission(id) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data) => missionsApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: missionKeys.all });
      toast.success("Mission updated", { description: "Everyone who joined has been notified." });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}

export function useCancelMission(id) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reason) => missionsApi.cancel(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: missionKeys.all });
      toast.success("Mission cancelled", { description: "We've let everyone know." });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}

export function useCheckIn(id) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (position) => missionsApi.checkIn(id, position),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: missionKeys.all });
      queryClient.invalidateQueries({ queryKey: ["me"] });
      toast.success("Checked in — thank you for showing up! 💚");
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}

export function useRateCrew(id) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ratings) => missionsApi.rate(id, ratings),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: missionKeys.detail(id) });
      toast.success("Thanks for rating your crew!", { description: "Ratings stay anonymous." });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}
