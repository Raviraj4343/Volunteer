import { useCallback, useEffect, useRef, useState } from "react";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { chatApi, getErrorMessage } from "@/services/api";
import { joinChat, leaveChat, on, sendChatMessage, sendTyping } from "@/services/realtime";

export const chatKeys = {
  messages: (missionId) => ["chat", missionId, "messages"],
};

const PAGE_SIZE = 30;

/** Apply `fn` to every page's items of the infinite query. */
function mapPages(old, fn) {
  if (!old) return old;
  return { ...old, pages: old.pages.map((page, i) => ({ ...page, items: fn(page.items, i) })) };
}

/**
 * Message history (cursor pagination, newest page first) + live updates.
 * Returns `messages` oldest → newest, ready to render top to bottom.
 */
export function useChatMessages(missionId) {
  const queryClient = useQueryClient();
  const key = chatKeys.messages(missionId);

  const query = useInfiniteQuery({
    queryKey: key,
    queryFn: ({ pageParam }) => chatApi.history(missionId, { before: pageParam, limit: PAGE_SIZE }),
    initialPageParam: undefined,
    getNextPageParam: (last) => (last.meta?.hasMore ? last.meta.nextCursor : undefined),
    enabled: Boolean(missionId),
    staleTime: Infinity, // the socket keeps it fresh
  });

  // Join the Socket.io room while this chat is open.
  const [joinError, setJoinError] = useState(null);
  useEffect(() => {
    if (!missionId) return;
    let cancelled = false;
    setJoinError(null);
    joinChat(missionId).catch((err) => !cancelled && setJoinError(err));
    return () => {
      cancelled = true;
      leaveChat(missionId);
    };
  }, [missionId]);

  // Live: new + deleted messages for this mission.
  useEffect(() => {
    if (!missionId) return;
    const offNew = on("message:new", (message) => {
      if (message.missionId !== missionId) return;
      queryClient.setQueryData(key, (old) =>
        mapPages(old, (items, i) => {
          if (items.some((m) => m.id === message.id)) return items; // already have it (e.g. from the ack)
          return i === 0 ? [...items, message] : items; // page 0 = newest
        })
      );
    });
    const offDeleted = on("message:deleted", ({ id, missionId: mId }) => {
      if (mId !== missionId) return;
      queryClient.setQueryData(key, (old) => mapPages(old, (items) => items.filter((m) => m.id !== id)));
    });
    return () => {
      offNew();
      offDeleted();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missionId, queryClient]);

  // pages: [newest, older, oldest…] → flatten oldest first.
  const messages = query.data ? [...query.data.pages].reverse().flatMap((p) => p.items) : [];

  return { ...query, messages, joinError };
}

/**
 * Sending with an optimistic "sending…" bubble. The bubble is swapped for the
 * saved message when the server acknowledges it (matched by `clientId`).
 */
export function useSendMessage(missionId) {
  const queryClient = useQueryClient();
  const [pending, setPending] = useState([]); // [{ clientId, text, createdAt, status: "sending" | "failed" }]

  const send = useCallback(
    async (text, existingClientId) => {
      const clientId = existingClientId ?? `c_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      setPending((list) => [
        ...list.filter((p) => p.clientId !== clientId),
        { clientId, text, createdAt: new Date().toISOString(), status: "sending" },
      ]);
      try {
        const saved = await sendChatMessage({ missionId, text, clientId });
        queryClient.setQueryData(chatKeys.messages(missionId), (old) =>
          mapPages(old, (items, i) => (i === 0 && !items.some((m) => m.id === saved.id) ? [...items, saved] : items))
        );
        setPending((list) => list.filter((p) => p.clientId !== clientId));
      } catch (error) {
        setPending((list) => list.map((p) => (p.clientId === clientId ? { ...p, status: "failed", error: getErrorMessage(error) } : p)));
        toast.error(getErrorMessage(error));
      }
    },
    [missionId, queryClient]
  );

  const retry = (item) => send(item.text, item.clientId);
  const discard = (clientId) => setPending((list) => list.filter((p) => p.clientId !== clientId));

  return { send, pending, retry, discard };
}

export function useDeleteMessage(missionId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: chatApi.deleteMessage,
    onSuccess: (_, id) => {
      queryClient.setQueryData(chatKeys.messages(missionId), (old) => mapPages(old, (items) => items.filter((m) => m.id !== id)));
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}

/** Who else is typing right now, plus a throttled `notifyTyping()` for the composer. */
export function useTyping(missionId, myId) {
  const [typers, setTypers] = useState({}); // userId → name
  const timers = useRef({});

  useEffect(() => {
    const allTimers = timers.current;
    const off = on("typing", ({ missionId: mId, user, isTyping }) => {
      if (mId !== missionId || user.id === myId) return;
      clearTimeout(allTimers[user.id]);
      if (isTyping) {
        setTypers((t) => ({ ...t, [user.id]: user.name }));
        // If the "stopped typing" event is lost, clear it anyway.
        allTimers[user.id] = setTimeout(() => setTypers(({ [user.id]: _, ...rest }) => rest), 5000);
      } else {
        setTypers(({ [user.id]: _, ...rest }) => rest);
      }
    });
    return () => {
      off();
      Object.values(allTimers).forEach(clearTimeout);
      setTypers({});
    };
  }, [missionId, myId]);

  const lastSent = useRef(0);
  const stopTimer = useRef(null);
  const notifyTyping = useCallback(() => {
    const now = Date.now();
    if (now - lastSent.current > 2500) {
      lastSent.current = now;
      sendTyping(missionId, true);
    }
    clearTimeout(stopTimer.current);
    stopTimer.current = setTimeout(() => {
      lastSent.current = 0;
      sendTyping(missionId, false);
    }, 3000);
  }, [missionId]);

  const stopTyping = useCallback(() => {
    clearTimeout(stopTimer.current);
    if (lastSent.current) sendTyping(missionId, false);
    lastSent.current = 0;
  }, [missionId]);

  return { typingNames: Object.values(typers), notifyTyping, stopTyping };
}
