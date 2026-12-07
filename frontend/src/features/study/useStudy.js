import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { studyApi, getErrorMessage } from "@/services/api";

export const studyKeys = {
  profile: ["study", "profile"],
  matches: (filters) => ["study", "matches", filters],
};

/** `data` is null when the user hasn't set up a study profile yet. */
export function useStudyProfile() {
  return useQuery({ queryKey: studyKeys.profile, queryFn: studyApi.getProfile });
}

export function useSaveStudyProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: studyApi.saveProfile,
    onSuccess: (profile) => {
      queryClient.setQueryData(studyKeys.profile, profile);
      queryClient.invalidateQueries({ queryKey: ["study", "matches"] });
      toast.success("Study profile saved", { description: "Here are people who fit your plans." });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}

export function useStudyMatches(filters, { enabled = true } = {}) {
  return useInfiniteQuery({
    queryKey: studyKeys.matches(filters),
    queryFn: ({ pageParam }) => studyApi.matches({ ...filters, page: pageParam, limit: 12 }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta?.hasMore ? last.meta.page + 1 : undefined),
    placeholderData: (previous) => previous,
    enabled,
  });
}
