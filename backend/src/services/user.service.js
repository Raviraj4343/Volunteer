/**
 * services/user.service.js — business logic about users: syncing from Clerk,
 * profiles, impact stats, badges, blocking.
 *
 * Why services? Controllers handle HTTP (req/res). Services hold the logic and
 * talk to the database. The same service can then be reused by sockets,
 * webhooks or scheduled jobs that have no req/res.
 *
 * Connects to: models/User.js, models/Mission.js, @clerk/express (clerkClient),
 * utils/serialize.js, utils/ApiError.js.
 * Used by: controllers/user.controller.js, controllers/webhook.controller.js,
 *          middlewares/auth.js, services/rating.service.js, services/mission.service.js.
 */
import { clerkClient } from "@clerk/express";
import { User } from "../models/User.js";
import { Mission } from "../models/Mission.js";
import { ApiError } from "../utils/ApiError.js";
import mongoose from "mongoose";
import { toPublicUser, idOf } from "../utils/serialize.js";
import { toPoint, fromPoint } from "../utils/geo.js";
import { notify } from "./notification.service.js";

/** Maps a Clerk user object (from webhook or API) to our User fields. */
export function mapClerkUser(clerkUser) {
  // Support both Clerk webhook (snake_case) and Backend API (camelCase)

  const clerkId = clerkUser.id;

  // Get primary email address
  const emailAddresses =
    clerkUser.email_addresses ?? clerkUser.emailAddresses ?? [];

  const primaryEmailId =
    clerkUser.primary_email_address_id ??
    clerkUser.primaryEmailAddressId;

  const primaryEmail = emailAddresses.find(
    (item) => item.id === primaryEmailId
  );

  const email =
    primaryEmail?.email_address ??
    primaryEmail?.emailAddress ??
    emailAddresses[0]?.email_address ??
    emailAddresses[0]?.emailAddress ??
    "";

  // Get first and last name
  const firstName = clerkUser.first_name ?? clerkUser.firstName ?? "";
  const lastName = clerkUser.last_name ?? clerkUser.lastName ?? "";

  // Name fallback: first + last → username → Volunteer
  const name =
    `${firstName} ${lastName}`.trim() ||
    clerkUser.username ||
    "Volunteer";

  // Get avatar URL
  const avatarUrl =
    clerkUser.image_url ??
    clerkUser.imageUrl ??
    "";

  return {
    clerkId,
    email,
    name,
    avatarUrl,
  };
}

/** Create or update our user from a Clerk webhook (user.created / user.updated). */
export async function upsertFromClerk(clerkUser) {
  const fields = mapClerkUser(clerkUser);

  // upsert = update if it exists, insert if not. Clerk retries webhooks, so
  // receiving the same event twice must give the same result (idempotent).
  return User.findOneAndUpdate(
    { clerkId: fields.clerkId },
    { $set: fields },
    { upsert: true, returnDocument: "after", runValidators: true }
  );
}

/** Fallback when a request arrives before the webhook created the user. */
export async function findOrCreateFromClerk(clerkUserId) {
  // The Backend API returns camelCase fields; mapClerkUser handles both shapes.
  const clerkUser = await clerkClient.users.getUser(clerkUserId);
  return upsertFromClerk(clerkUser);
}

/** user.deleted webhook: keep the document (old missions/messages still point to it) but wipe personal data. */
export async function softDeleteByClerkId(clerkId) {
  // updateOne skips schema validators by default, so the empty email is allowed here.
  await User.updateOne(
    { clerkId },
    {
      $set: {
        deletedAt: new Date(),
        name: "Deleted user",
        email: "",
        avatarUrl: null,
        bio: "",
      },
    }
  );
}

/** The logged-in user's own profile shape. `user` is a document or a lean object. */
function toOwnProfile(user) {
  const { blockedUsers = [], homeLocation, ...rest } = user.toJSON ? user.toJSON() : user;
  return {
    ...rest,
    id: idOf(user),
    email: user.email, // toJSON() strips email for everyone; the owner may see it
    homeLocation: fromPoint(homeLocation),
    blockedUsers: blockedUsers.map(idOf),
  };
}

/** Full profile for the logged-in user. Unlike other people, they may see their own email. */
export async function getMe(userId) {
  const user = await User.findById(userId);
  if (!user || user.deletedAt) throw ApiError.notFound("User not found");
  return toOwnProfile(user);
}

export async function getPublicProfile(userId, viewerId) {
  const user = await User.findOne({ _id: userId, deletedAt: null }).lean();
  if (!user) throw ApiError.notFound("User not found");

  // Blocked (either way)? Pretend they don't exist rather than reveal the block.
  if (idOf(userId) !== idOf(viewerId)) {
    const hidden = await getHiddenUserIds(viewerId);
    if (hidden.some((id) => idOf(id) === idOf(userId))) throw ApiError.notFound("User not found");
  }

  const { missionsJoined, missionsCompleted, missionsHosted, hoursContributed } = user.stats ?? {};
  return {
    ...toPublicUser(user),
    joinedAt: user.createdAt,
    ratingsCount: user.reliability?.count ?? 0,
    // noShows stays private.
    stats: { missionsJoined, missionsCompleted, missionsHosted, hoursContributed },
    badges: user.badges ?? [],
  };
}

export async function updateMe(userId, updates) {
  const $set = {};
  const $unset = {};
  for (const [key, value] of Object.entries(updates)) {
    if (key === "homeLocation") {
      if (value) $set.homeLocation = toPoint(value);
      else $unset.homeLocation = "";
    } else {
      $set[key] = value;
    }
  }

  // runValidators: update queries skip schema validation by default!
  const user = await User.findOneAndUpdate(
    { _id: userId, deletedAt: null },
    { ...(Object.keys($set).length && { $set }), ...(Object.keys($unset).length && { $unset }) },
    { returnDocument: "after", runValidators: true }
  );
  if (!user) throw ApiError.notFound("User not found");
  return toOwnProfile(user);
}

/**
 * Impact stats for the Profile screen: missions joined/hosted/completed,
 * hours contributed, reliability, badges, plus a breakdown by category.
 */
export async function getImpactStats(userId) {
  const user = await User.findById(userId).select("stats reliability badges").lean();
  if (!user) throw ApiError.notFound("User not found");

  // Breakdown of missions the user actually showed up to (checked in).
  // aggregate() does NOT cast ids like find() does, so convert explicitly.
  const id = new mongoose.Types.ObjectId(String(userId));
  const byCategory = await Mission.aggregate([
    { $match: { "checkIns.user": id, status: { $ne: "cancelled" } } },
    { $group: { _id: "$category", count: { $sum: 1 }, hours: { $sum: "$durationHours" } } },
    { $project: { _id: 0, category: "$_id", count: 1, hours: 1 } },
    { $sort: { count: -1 } },
  ]);

  return {
    ...user.stats,
    reliability: user.reliability?.average ?? 5,
    ratingsCount: user.reliability?.count ?? 0,
    badges: user.badges ?? [],
    byCategory,
  };
}

// Badge rules: `test` gets the user's stats. Add more whenever you like.
export const BADGE_RULES = [
  { key: "first_mission", label: "First mission", test: (s) => s.missionsCompleted >= 1 },
  { key: "ten_missions", label: "Regular", test: (s) => s.missionsCompleted >= 10 },
  { key: "host", label: "Organiser", test: (s) => s.missionsHosted >= 1 },
  { key: "ten_hours", label: "10 hours", test: (s) => s.hoursContributed >= 10 },
  { key: "fifty_hours", label: "50 hours", test: (s) => s.hoursContributed >= 50 },
];

/** Award badges after stats change. Called after check-in, mission creation and ratings. Returns new badges. */
export async function evaluateBadges(userId) {
  const user = await User.findById(userId).select("stats badges").lean();
  if (!user) return [];

  const owned = new Set((user.badges ?? []).map((b) => b.key));
  const earned = [];

  for (const rule of BADGE_RULES) {
    if (owned.has(rule.key) || !rule.test(user.stats ?? {})) continue;
    // The "badges.key: $ne" filter makes this safe if two requests award the same badge at once.
    const { modifiedCount } = await User.updateOne(
      { _id: userId, "badges.key": { $ne: rule.key } },
      { $push: { badges: { key: rule.key, label: rule.label, earnedAt: new Date() } } }
    );
    if (!modifiedCount) continue;

    earned.push(rule.key);
    await notify(userId, {
      type: "badge_earned",
      title: `You earned a badge: ${rule.label}`,
      body: "Nice work! It's now on your profile.",
      link: "/profile",
    });
  }
  return earned;
}

export async function blockUser(userId, targetId) {
  if (idOf(userId) === idOf(targetId)) throw ApiError.badRequest("You can't block yourself.");
  const exists = await User.exists({ _id: targetId, deletedAt: null });
  if (!exists) throw ApiError.notFound("User not found");
  // $addToSet: blocking twice doesn't add a duplicate.
  await User.updateOne({ _id: userId }, { $addToSet: { blockedUsers: targetId } });
}

export async function unblockUser(userId, targetId) {
  await User.updateOne({ _id: userId }, { $pull: { blockedUsers: targetId } });
}

/** Ids the viewer shouldn't see: people they blocked + people who blocked them. */
export async function getHiddenUserIds(userId) {
  // Used by mission.service (hide their missions) and chat (hide their messages).
  const [me, blockedMe] = await Promise.all([
    User.findById(userId).select("blockedUsers").lean(),
    User.find({ blockedUsers: userId }).distinct("_id"),
  ]);
  return [...(me?.blockedUsers ?? []), ...blockedMe];
}
