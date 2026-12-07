/**
 * controllers/chat.controller.js — REST side of chat: loading message history.
 * Sending messages happens over Socket.io (sockets/chat.socket.js), not REST.
 *
 * Connects to: services/chat.service.js, utils/apiResponse.js.
 * Used by: routes/chat.routes.js.
 */
import * as chatService from "../services/chat.service.js";
import { sendSuccess } from "../utils/apiResponse.js";

// GET /api/missions/:id/messages?before=<messageId>&limit=30
export async function getMessages(req, res) {
  const { before, limit } = req.validated.query;
  const result = await chatService.getHistory(req.validated.params.id, req.user, { before, limit });
  // The frontend calls this again with ?before=<nextCursor> when the user scrolls up.
  sendSuccess(res, result.items, { meta: { nextCursor: result.nextCursor, hasMore: result.hasMore } });
}

// DELETE /api/messages/:id
export async function deleteMessage(req, res) {
  const { id, missionId } = await chatService.deleteMessage(req.validated.params.id, req.user);
  req.app.get("io")?.to(chatService.missionRoom(missionId)).emit("message:deleted", { id, missionId });
  sendSuccess(res, null, { message: "Message deleted" });
}
