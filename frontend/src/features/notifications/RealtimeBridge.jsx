import { useEffect } from "react";
import { useNavigate } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { connectRealtime, disconnectRealtime, on } from "@/services/realtime";
import { notificationKeys } from "./useNotifications";

/**
 * Mounted once inside the signed-in layout. Opens the Socket.io connection and
 * turns server pushes into cache updates + toasts.
 */
export function RealtimeBridge() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  useEffect(() => {
    connectRealtime();

    const offs = [
      on("notification:new", (n) => {
        queryClient.invalidateQueries({ queryKey: notificationKeys.all });
        // Chat notifications are noisy and the Chats tab already shows them; toast the rest.
        if (n.type !== "new_message") {
          toast(n.title, {
            description: n.body || undefined,
            action: n.link ? { label: "View", onClick: () => navigate(n.link) } : undefined,
          });
        }
        if (n.type === "badge_earned" || n.type === "rating_received") {
          queryClient.invalidateQueries({ queryKey: ["me"] });
        }
      }),
      // Someone joined/left a mission whose chat is open: refresh its member count.
      on("mission:updated", ({ id } = {}) => {
        queryClient.invalidateQueries({ queryKey: id ? ["missions", "detail", id] : ["missions"] });
      }),
    ];

    return () => {
      offs.forEach((off) => off());
      disconnectRealtime();
    };
  }, [queryClient, navigate]);

  return null;
}
