/**
 * validators/chat.validator.js — rules for chat history (REST) and for
 * messages arriving over Socket.io.
 *
 * Connects to: routes/chat.routes.js, sockets/chat.socket.js, config/constants.js.
 * ⚠️ Socket events skip Express middleware entirely — so the socket handler must
 *    call sendMessageSchema.safeParse() ITSELF.
 */
import { z } from "zod";
import { CHAT } from "../config/constants.js";
import { objectId } from "./common.validator.js";

// GET /missions/:id/messages?before=<messageId>&limit=30
export const messageHistoryQuery = z.object({
  before: objectId.optional(), // cursor: "give me messages older than this one"
  limit: z.coerce.number().int().min(1).max(50).default(CHAT.HISTORY_PAGE_SIZE),
});

// socket event "message:send" payload
export const sendMessageSchema = z.object({
  missionId: objectId,
  text: z.string().trim().min(1, "Message is empty").max(CHAT.MAX_MESSAGE_LENGTH),
  // Temporary id from the frontend, so it can swap its "sending…" bubble for the saved message.
  clientId: z.string().max(64).optional(),
});

// socket events "chat:join" / "chat:leave" / "typing"
export const missionRoomSchema = z.object({ missionId: objectId });
