import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { notificationsApi, getErrorMessage } from "@/services/api";

export const notificationKeys = {
  all: ["notifications"],
  list: ["notifications", "list"],
  unread: ["notifications", "unread"],
};

export function useNotifications() {
  return useInfiniteQuery({
    queryKey: notificationKeys.list,
    queryFn: ({ pageParam }) => notificationsApi.list({ page: pageParam, limit: 20 }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta?.hasMore ? last.meta.page + 1 : undefined),
  });
}

/** Unread count for the nav badge. limit=1 keeps it cheap: we only need `unreadCount`. */
export function useUnreadCount() {
  const { data } = useQuery({
    queryKey: notificationKeys.unread,
    queryFn: () => notificationsApi.list({ limit: 1 }),
    select: (res) => res.unreadCount ?? 0,
    refetchInterval: 120_000, // safety net if the socket drops; live updates come from RealtimeBridge
  });
  return data ?? 0;
}

export function useMarkRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: notificationsApi.markRead,
    onMutate: async (id) => {
      // Optimistic: mark it read right away so the dot disappears on tap.
      await queryClient.cancelQueries({ queryKey: notificationKeys.list });
      queryClient.setQueryData(notificationKeys.list, (old) =>
        old && {
          ...old,
          pages: old.pages.map((p) => ({ ...p, items: p.items.map((n) => (n.id === id ? { ...n, read: true } : n)) })),
        }
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  });
}

export function useMarkAllRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: notificationsApi.markAllRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}
