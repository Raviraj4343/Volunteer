/**
 * sockets/chat.socket.js — real-time events for mission group chats.
 *
 * Events (client → server):
 *   "chat:join"      { missionId }               → enter the mission's room
 *   "chat:leave"     { missionId }               → leave the room
 *   "message:send"   { missionId, text, clientId } (with ack callback)
 *   "typing"         { missionId, isTyping }
 * Events (server → client):
 *   "message:new"    the saved message
 *   "typing"         { missionId, user, isTyping }
 *
 * Connects to: sockets/index.js (calls registerChatHandlers), services/chat.service.js
 * (assertMember, createMessage), validators/chat.validator.js (sendMessageSchema),
 * services/notification.service.js (notify offline members).
 */
import { assertMember, createMessage, missionRoom as room } from "../services/chat.service.js";
import { sendMessageSchema, missionRoomSchema } from "../validators/chat.validator.js";

// Simple per-socket spam limit: at most 10 messages per 10 seconds.
const RATE = { max: 10, windowMs: 10_000 };

/** Safe reply: the client may not have passed an ack callback. */
const reply = (ack, data) => (typeof ack === "function" ? ack(data) : undefined);

/** Only known errors (ApiError) are shown to the user; anything else gets a generic message. */
const errorMessage = (err, fallback) => (err?.isOperational ? err.message : fallback);

export function registerChatHandlers(io, socket) {
  const user = socket.data.user;
  let sentAt = []; // timestamps of recent messages from this socket

  socket.on("chat:join", async (payload, ack) => {
    const parsed = missionRoomSchema.safeParse(payload);
    if (!parsed.success) return reply(ack, { ok: false, message: "Invalid mission id" });
    try {
      // NEVER let non-members into a room: they'd receive every message.
      await assertMember(parsed.data.missionId, user._id);
      socket.join(room(parsed.data.missionId));
      reply(ack, { ok: true });
    } catch (err) {
      reply(ack, { ok: false, message: errorMessage(err, "Couldn't open this chat.") });
    }
  });

  socket.on("chat:leave", (payload) => {
    const parsed = missionRoomSchema.safeParse(payload);
    if (parsed.success) socket.leave(room(parsed.data.missionId));
  });

  socket.on("message:send", async (payload, ack) => {
    // Socket events skip Express middleware, so validate here.
    const parsed = sendMessageSchema.safeParse(payload);
    if (!parsed.success) {
      return reply(ack, { ok: false, message: parsed.error.issues[0]?.message ?? "Invalid message" });
    }

    const now = Date.now();
    sentAt = sentAt.filter((t) => now - t < RATE.windowMs);
    if (sentAt.length >= RATE.max) {
      return reply(ack, { ok: false, message: "You're sending messages too fast. Slow down a little." });
    }
    sentAt.push(now);

    const { missionId, text, clientId } = parsed.data;
    try {
      // createMessage checks membership again: being in the room isn't proof.
      const message = await createMessage({ missionId, sender: user, text });
      // io.to() = EVERYONE in the room, including the sender's other tabs.
      io.to(room(missionId)).emit("message:new", { ...message, clientId });
      reply(ack, { ok: true, message: { ...message, clientId } });
    } catch (err) {
      reply(ack, { ok: false, message: errorMessage(err, "Couldn't send. Try again.") });
    }
  });

  socket.on("typing", (payload) => {
    const parsed = missionRoomSchema.safeParse(payload);
    if (!parsed.success) return;
    const { missionId } = parsed.data;
    // Cheap membership check: only sockets that passed chat:join are in the room.
    if (!socket.rooms.has(room(missionId))) return;
    // socket.to() = everyone in the room EXCEPT this socket.
    socket.to(room(missionId)).emit("typing", {
      missionId,
      user: { id: String(user._id), name: user.name },
      isTyping: Boolean(payload.isTyping),
    });
  });
}
