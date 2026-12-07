/**
 * services/chat.service.js — saves and loads mission chat messages.
 * Shared by REST (history) and Socket.io (live messages).
 *
 * Connects to: models/Message.js, models/Mission.js, services/user.service.js
 * (hidden users), services/notification.service.js, utils/ApiError.js.
 * Used by: controllers/chat.controller.js, sockets/chat.socket.js.
 */
import { Message } from "../models/Message.js";
import { Mission } from "../models/Mission.js";
import { ApiError } from "../utils/ApiError.js";
import { toMessageDTO, idOf } from "../utils/serialize.js";
import { getIO } from "../sockets/index.js";
import { getHiddenUserIds } from "./user.service.js";
import { notifyMany } from "./notification.service.js";
import { Notification } from "../models/Notification.js";

const SENDER_FIELDS = "name avatarUrl";
export const missionRoom = (missionId) => `mission:${missionId}`;

/** Throws unless the user is a member of the mission. Reused by REST and sockets. */
export async function assertMember(missionId, userId) {
  // exists() is cheaper than findOne(): it only returns the _id.
  const ok = await Mission.exists({ _id: missionId, members: userId, isHidden: false });
  if (!ok) throw ApiError.forbidden("Join this mission to see its chat.");
}

/**
 * Cursor pagination: returns `limit` messages older than `before`.
 * Better than skip/limit for chats: new messages arriving don't shift the pages.
 */
export async function getHistory(missionId, user, { before, limit }) {
  await assertMember(missionId, user._id);

  const filter = { mission: missionId, deletedAt: null };
  // ObjectIds grow over time, so "older than this message" = smaller _id.
  if (before) filter._id = { $lt: before };

  // Hide messages from people you blocked or who blocked you (system messages have sender null).
  const hidden = await getHiddenUserIds(user._id);
  if (hidden.length) filter.sender = { $nin: hidden };

  // Fetch one extra: if it exists, there's another page.
  const results = await Message.find(filter)
    .sort({ _id: -1 })
    .limit(limit + 1)
    .populate("sender", SENDER_FIELDS)
    .lean();

  const hasMore = results.length > limit;
  if (hasMore) results.pop();

  // Newest-first from the DB → oldest-first for display.
  const items = results.reverse().map(toMessageDTO);
  return { items, nextCursor: hasMore ? items[0].id : null, hasMore };
}

export async function createMessage({ missionId, sender, text }) {
  // Check membership on EVERY send: being in the socket room isn't proof (they may have left).
  await assertMember(missionId, sender._id);

  const message = await Message.create({ mission: missionId, sender: sender._id, type: "text", text });
  await message.populate("sender", SENDER_FIELDS);

  const dto = toMessageDTO(message.toObject());
  await notifyAbsentMembers(missionId, sender, text);
  return dto;
}

/**
 * "new_message" for members who don't have this chat open. To avoid one notification
 * per message, someone who already has an unread one for this chat gets no more.
 */
async function notifyAbsentMembers(missionId, sender, text) {
  const io = getIO();
  const mission = await Mission.findById(missionId).select("members title").lean();
  if (!mission) return;

  const link = `/chats/${missionId}`;
  const inRoom = io?.sockets.adapter.rooms.get(missionRoom(missionId)) ?? new Set();
  const viewing = new Set([...inRoom].map((sid) => idOf(io.sockets.sockets.get(sid)?.data.user?._id)));

  const candidates = mission.members.map(idOf).filter((id) => id !== idOf(sender._id) && !viewing.has(id));
  if (!candidates.length) return;

  const alreadyNotified = await Notification.find({
    user: { $in: candidates },
    type: "new_message",
    link,
    readAt: null,
  }).distinct("user");
  const skip = new Set(alreadyNotified.map(idOf));

  await notifyMany(candidates.filter((id) => !skip.has(id)), {
    type: "new_message",
    title: `New message in ${mission.title}`,
    body: `${sender.name}: ${text}`,
    link,
    actor: sender._id,
  });
}

/** "Rohan joined", "Mission cancelled"… Saved like any message and pushed live to open chats. */
export async function createSystemMessage(missionId, text) {
  const message = await Message.create({ mission: missionId, type: "system", text });
  const dto = toMessageDTO(message.toObject());
  getIO()?.to(missionRoom(missionId)).emit("message:new", dto);
  return dto;
}

/** Soft delete: only the sender (or an admin). Returns { id, missionId } for the live update. */
export async function deleteMessage(messageId, user) {
  const message = await Message.findOne({ _id: messageId, deletedAt: null });
  if (!message) throw ApiError.notFound("Message not found");

  const isSender = idOf(message.sender) === idOf(user._id);
  if (!isSender && user.role !== "admin") throw ApiError.forbidden("You can only delete your own messages.");

  message.deletedAt = new Date();
  await message.save();
  return { id: idOf(message), missionId: idOf(message.mission) };
}
