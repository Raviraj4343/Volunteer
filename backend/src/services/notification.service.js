/**
 * services/notification.service.js — creates notifications and pushes them
 * live to the user's open tabs through Socket.io.
 *
 * Connects to: models/Notification.js, sockets/index.js (getIO → emit to the
 * user's personal room `user:<id>`), utils/pagination.js.
 * Used by: services/mission.service.js, rating.service.js, user.service.js,
 *          controllers/notification.controller.js.
 */
import { Notification } from "../models/Notification.js";
import { getIO } from "../sockets/index.js";
import { buildMeta } from "../utils/pagination.js";
import { toNotificationDTO } from "../utils/serialize.js";
import { ApiError } from "../utils/ApiError.js";

const userRoom = (userId) => `user:${userId}`;

/**
 * Notifications are "nice to have": a failure is logged, never thrown, so it can't
 * break the action that triggered it (like joining a mission).
 */
export async function notify(userId, { type, title, body = "", link = "", actor = null }) {
  return notifyMany([userId], { type, title, body, link, actor }).then((list) => list[0] ?? null);
}

export async function notifyMany(userIds, { type, title, body = "", link = "", actor = null }) {
  try {
    // Never notify people about their own actions, and only once per person.
    const recipients = [...new Set(userIds.map(String))].filter((id) => !actor || id !== String(actor));
    if (!recipients.length) return [];

    const docs = await Notification.insertMany(
      recipients.map((user) => ({
        user,
        type,
        title: title.slice(0, 120),
        body: body.slice(0, 300),
        link,
        actor,
      }))
    );

    // Push live to every open tab of each recipient (their personal room).
    const io = getIO();
    if (io) {
      const populated = await Notification.populate(docs, { path: "actor", select: "name avatarUrl" });
      for (const n of populated) {
        io.to(userRoom(n.user)).emit("notification:new", toNotificationDTO(n.toObject()));
      }
    }
    return docs;
  } catch (err) {
    console.error(`Notification "${type}" failed:`, err.message);
    return [];
  }
}

export async function listNotifications(userId, { page, limit, skip }) {
  const [items, total, unreadCount] = await Promise.all([
    Notification.find({ user: userId })
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate("actor", "name avatarUrl")
      .lean(),
    Notification.countDocuments({ user: userId }),
    Notification.countDocuments({ user: userId, readAt: null }),
  ]);
  return { items: items.map(toNotificationDTO), unreadCount, meta: buildMeta({ page, limit, total }) };
}

export async function markRead(userId, notificationId) {
  // `user: userId` in the filter stops anyone marking someone else's notification
  // by guessing ids (an "IDOR" bug).
  const result = await Notification.updateOne(
    { _id: notificationId, user: userId },
    { $set: { readAt: new Date() } }
  );
  if (!result.matchedCount) throw ApiError.notFound("Notification not found");
}

export async function markAllRead(userId) {
  await Notification.updateMany({ user: userId, readAt: null }, { $set: { readAt: new Date() } });
}
