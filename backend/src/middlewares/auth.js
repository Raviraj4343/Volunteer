/**
 * middlewares/auth.js — protects routes and loads the logged-in user.
 *
 * How auth works in this app:
 *   frontend → Clerk gives a session token → sent as "Authorization: Bearer <token>"
 *   app.js   → clerkMiddleware() verifies it and attaches auth info to req
 *   here     → requireUser turns "Clerk user id" into OUR MongoDB User (req.user)
 *
 * Connects to: @clerk/express (getAuth), models/User.js,
 * services/user.service.js (findOrCreateFromClerk), utils/ApiError.js.
 * Used by: every file in routes/ (except webhooks + health).
 */
import { getAuth } from "@clerk/express";
import { User } from "../models/User.js";
import { ApiError } from "../utils/ApiError.js";
import { findOrCreateFromClerk } from "../services/user.service.js";

/** Loads OUR user for the Clerk id in the request. Returns null if signed out. */
async function loadUser(req, { create }) {
  // getAuth gives the CLERK id ("user_2ab…"), not a Mongo id.
  const { userId } = getAuth(req);
  if (!userId) return null;

  let user = await User.findOne({ clerkId: userId });
  // The webhook may not have arrived yet: fetch the user from Clerk and create them.
  if (!user && create) user = await findOrCreateFromClerk(userId);
  return user;
}

export async function requireUser(req, res, next) {
  // Express 5 sends errors thrown in async middleware to errorHandler for us.
  const user = await loadUser(req, { create: true });

  if (!user || user.deletedAt) throw ApiError.unauthorized();
  if (user.isBanned) throw ApiError.forbidden("Your account is suspended.");

  req.user = user;
  next();
}

export function requireAdmin(req, res, next) {
  // Must run AFTER requireUser. Make yourself admin by setting role: "admin" in Atlas.
  if (req.user?.role !== "admin") throw ApiError.forbidden();
  next();
}

/** Like requireUser but never throws: signed-out visitors get req.user = undefined. */
export async function optionalUser(req, res, next) {
  try {
    const user = await loadUser(req, { create: false });
    if (user && !user.deletedAt && !user.isBanned) req.user = user;
  } catch {
    // A public page should still load if the lookup fails.
  }
  next();
}
