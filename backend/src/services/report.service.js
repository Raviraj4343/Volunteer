/**
 * services/report.service.js — creating reports and admin moderation actions.
 *
 * Connects to: models/Report.js, models/Mission.js, models/User.js,
 * models/Message.js, utils/pagination.js, utils/ApiError.js.
 * Used by: controllers/report.controller.js, controllers/admin.controller.js.
 */
import { Report } from "../models/Report.js";
import { Mission } from "../models/Mission.js";
import { User } from "../models/User.js";
import { Message } from "../models/Message.js";
import { ApiError } from "../utils/ApiError.js";
import { buildMeta } from "../utils/pagination.js";
import { clerkClient } from "@clerk/express";
import { getIO } from "../sockets/index.js";

const TARGET_MODELS = { mission: Mission, user: User, message: Message };
const TARGET_MODEL_NAMES = { mission: "Mission", user: "User", message: "Message" };

// A mission with this many open reports is hidden until an admin looks at it.
const AUTO_HIDE_AFTER_REPORTS = 5;

const idOf = (v) => (v == null ? null : String(v._id ?? v));

/** Who "owns" a target: the user themselves, the mission's host, or the message's sender. */
async function findTargetOwner(targetType, targetId) {
  if (targetType === "user") return targetId;
  if (targetType === "mission") return (await Mission.findById(targetId).select("host").lean())?.host;
  return (await Message.findById(targetId).select("sender").lean())?.sender;
}

export async function createReport(reporterId, { targetType, targetId, reason, details }) {
  const exists = await TARGET_MODELS[targetType].exists({ _id: targetId });
  if (!exists) throw ApiError.notFound("We couldn't find what you're reporting.");

  const owner = await findTargetOwner(targetType, targetId);
  if (owner && idOf(owner) === idOf(reporterId)) throw ApiError.badRequest("You can't report yourself.");

  try {
    await Report.create({
      reporter: reporterId,
      targetType,
      targetId,
      targetModel: TARGET_MODEL_NAMES[targetType],
      reason,
      details,
    });
  } catch (err) {
    // Unique index (reporter + target): reporting the same thing twice is fine, nothing to add.
    if (err.code === 11000) return { duplicate: true };
    throw err;
  }

  if (targetType === "mission") {
    const open = await Report.countDocuments({ targetId, status: "open" });
    if (open >= AUTO_HIDE_AFTER_REPORTS) await Mission.updateOne({ _id: targetId }, { isHidden: true });
  }
  return { duplicate: false };
}

/** A short, safe summary of the reported thing for the admin queue. */
function summarizeTarget(report) {
  const t = report.targetId;
  if (!t || !t._id) return null; // deleted since
  if (report.targetType === "mission") return { id: idOf(t), title: t.title, host: idOf(t.host), isHidden: t.isHidden };
  if (report.targetType === "user") return { id: idOf(t), name: t.name, isBanned: t.isBanned };
  return { id: idOf(t), text: t.text, sender: idOf(t.sender), mission: idOf(t.mission), deleted: Boolean(t.deletedAt) };
}

export async function listReports({ status, page, limit, skip }) {
  const filter = { status };
  const [reports, total] = await Promise.all([
    Report.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate("reporter", "name")
      // refPath in models/Report.js lets one field point at Mission, User or Message.
      .populate("targetId")
      .lean(),
    Report.countDocuments(filter),
  ]);

  const items = reports.map((r) => ({
    id: idOf(r._id),
    targetType: r.targetType,
    target: summarizeTarget(r),
    reason: r.reason,
    details: r.details,
    status: r.status,
    reporter: r.reporter ? { id: idOf(r.reporter), name: r.reporter.name } : null,
    resolutionNote: r.resolutionNote,
    createdAt: r.createdAt,
  }));
  return { items, meta: buildMeta({ page, limit, total }) };
}

export async function resolveReport(reportId, admin, { status, resolutionNote, action = "none" }) {
  const report = await Report.findById(reportId);
  if (!report) throw ApiError.notFound("Report not found");

  const { targetType, targetId } = report;
  if (action === "hide_mission") {
    if (targetType !== "mission") throw ApiError.badRequest("This report isn't about a mission.");
    await Mission.updateOne({ _id: targetId }, { isHidden: true });
  } else if (action === "delete_message") {
    if (targetType !== "message") throw ApiError.badRequest("This report isn't about a message.");
    await Message.updateOne({ _id: targetId }, { deletedAt: new Date() });
  } else if (action === "ban_user") {
    // Ban the reported user, or the author of the reported mission/message.
    const owner = await findTargetOwner(targetType, targetId);
    if (!owner) throw ApiError.notFound("The person behind this report no longer exists.");
    await setUserBan(owner, true, admin);
  }

  report.status = status;
  report.resolvedBy = admin._id;
  if (resolutionNote !== undefined) report.resolutionNote = resolutionNote;
  await report.save();
  return { id: idOf(report._id), status: report.status, action };
}

export async function setUserBan(userId, banned, admin) {
  const user = await User.findById(userId);
  if (!user) throw ApiError.notFound("User not found");
  if (admin && idOf(admin._id) === idOf(user._id)) throw ApiError.badRequest("You can't ban yourself.");
  if (user.role === "admin") throw ApiError.forbidden("Admins can't be banned here.");

  // updateOne (not save) so a soft-deleted user with an empty email can still be banned.
  await User.updateOne({ _id: user._id }, { $set: { isBanned: banned } });
  user.isBanned = banned;

  if (banned) {
    // Kick them out of any open chats right away.
    getIO()?.in(`user:${user._id}`).disconnectSockets(true);
  }

  // Also (un)ban in Clerk so they can't sign in at all. If Clerk fails, our own
  // isBanned flag still blocks every API request, so just log it.
  try {
    if (banned) await clerkClient.users.banUser(user.clerkId);
    else await clerkClient.users.unbanUser(user.clerkId);
  } catch (err) {
    console.error("Clerk ban sync failed:", err.errors?.[0]?.longMessage ?? err.message ?? err.status);
  }
  return { id: idOf(user._id), isBanned: user.isBanned };
}
