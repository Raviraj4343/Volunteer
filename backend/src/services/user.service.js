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
import { toPublicUser } from "../utils/serialize.js";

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

/** Full profile for the logged-in user. Unlike other people, they may see their own email. */
export async function getMe(userId) {
  const user = await User.findById(userId);
  if (!user || user.deletedAt) throw ApiError.notFound("User not found");

  // toJSON() strips email for everyone (see models/User.js), so add it back for the owner.
  return { ...user.toJSON(), email: user.email };
}

export async function getPublicProfile(userId, viewerId) {
  // TODO:
  //   1. find user (not deleted) → else ApiError.notFound("User not found")
  //   2. if the viewer is blocked by this user (or blocked them) → 404 as well (don't reveal it)
  //   3. return { ...toPublicUser(user), stats, badges, reliability }
}

export async function updateMe(userId, updates) {
  // TODO: User.findByIdAndUpdate(userId, { $set: updates }, { new: true, runValidators: true })
  // HINT: runValidators: true — update queries skip schema validation by default!
}

/**
 * Impact stats for the Profile screen: missions joined/hosted/completed,
 * hours contributed, reliability, badges, plus a breakdown by category.
 */
export async function getImpactStats(userId) {
  // TODO:
  //   1. Read the stored counters from user.stats (cheap)
  //   2. Category breakdown with an aggregation:
  //        Mission.aggregate([
  //          { $match: { members: userId, status: "completed" } },
  //          { $group: { _id: "$category", count: { $sum: 1 }, hours: { $sum: "$durationHours" } } }
  //        ])
  //   3. return { ...stats, reliability, badges, byCategory }
  // HINT: In aggregate(), ids are NOT auto-cast — wrap with new mongoose.Types.ObjectId(userId).
  //       Search: "mongodb aggregation $group".
}

/** Award badges after stats change. Called from mission.service (check-in) and rating.service. */
export async function evaluateBadges(userId) {
  // TODO: define a small list of rules, e.g.
  //   { key: "first_mission",  label: "First mission",  test: (s) => s.missionsCompleted >= 1 }
  //   { key: "ten_missions",   label: "Regular",        test: (s) => s.missionsCompleted >= 10 }
  //   { key: "host",           label: "Organiser",      test: (s) => s.missionsHosted >= 1 }
  //   { key: "fifty_hours",    label: "50 hours",       test: (s) => s.hoursContributed >= 50 }
  //   For each rule passed and not already earned → $push to badges + notify (badge_earned).
}

export async function blockUser(userId, targetId) {
  // TODO:
  //   1. can't block yourself → ApiError.badRequest
  //   2. target must exist → ApiError.notFound
  //   3. User.updateOne({ _id: userId }, { $addToSet: { blockedUsers: targetId } })
}

export async function unblockUser(userId, targetId) {
  // TODO: $pull targetId from blockedUsers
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
