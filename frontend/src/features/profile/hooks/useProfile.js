import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { usersApi, getErrorMessage } from "@/services/api";

export const userKeys = {
  me: ["me"],
  stats: ["me", "stats"],
  detail: (id) => ["users", id],
  ratings: (id) => ["users", id, "ratings"],
};

/**
 * The signed-in user's own profile from OUR database (not Clerk).
 * Its `id` is the one the backend uses everywhere (message.sender.id, member ids…),
 * so use it — not the Clerk id — to answer "is this me?".
 */
export function useMe() {
  return useQuery({ queryKey: userKeys.me, queryFn: usersApi.me, staleTime: 5 * 60_000 });
}

export function useMyStats() {
  return useQuery({ queryKey: userKeys.stats, queryFn: usersApi.myStats });
}

export function useUpdateMe() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: usersApi.updateMe,
    onSuccess: (me) => {
      queryClient.setQueryData(userKeys.me, me);
      // Home location changes distances everywhere.
      queryClient.invalidateQueries({ queryKey: ["missions"] });
      toast.success("Profile updated");
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}

export function useUserProfile(id) {
  return useQuery({ queryKey: userKeys.detail(id), queryFn: () => usersApi.get(id), enabled: Boolean(id) });
}

export function useUserRatings(id) {
  return useInfiniteQuery({
    queryKey: userKeys.ratings(id),
    queryFn: ({ pageParam }) => usersApi.ratings(id, { page: pageParam, limit: 10 }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta?.hasMore ? last.meta.page + 1 : undefined),
    enabled: Boolean(id),
  });
}
