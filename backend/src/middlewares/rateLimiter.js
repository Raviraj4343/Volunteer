/**
 * middlewares/rateLimiter.js — limits how many requests one client can make,
 * protecting the API from spam, brute force and runaway frontend loops.
 *
 * Connects to: express-rate-limit, config/env.js (window + max).
 * Used in: app.js (apiLimiter on all /api routes) and specific routes that
 * need stricter limits (reports, mission creation, uploads).
 */
import { rateLimit, ipKeyGenerator } from "express-rate-limit";
import { getAuth } from "@clerk/express";
import { env } from "../config/env.js";

// TODO: fill in the options for each limiter:
//   windowMs        → env.RATE_LIMIT_WINDOW_MS (15 min)
//   limit           → env.RATE_LIMIT_MAX
//   standardHeaders → "draft-8"  (sends RateLimit-* headers)
//   legacyHeaders   → false
//   handler / message → respond in OUR shape: { success: false, data: null, message: "Too many requests…" }
// HINT: Search "express-rate-limit options", "express-rate-limit keyGenerator".
//       For per-user limits, keyGenerator can use the Clerk userId instead of the IP.
//       Remember app.set("trust proxy", 1) in app.js or every user shares one IP in production!

/**
 * Signed-in users are limited per account; everyone else per IP.
 * Why: on college/office Wi-Fi hundreds of people share one IP, and per-IP limits
 * would block all of them because of one heavy user.
 * ipKeyGenerator groups IPv6 addresses by /56, so one machine can't dodge the limit
 * by rotating through its many IPv6 addresses.
 */
function userOrIpKey(req) {
  const userId = getAuth(req)?.userId;
  return userId ? `user:${userId}` : `ip:${ipKeyGenerator(req.ip)}`;
}

const commonOptions = {
  standardHeaders: "draft-8",
  keyGenerator: userOrIpKey,
  legacyHeaders: false,

  handler: (req, res)=>{
    return res.status(429).json({
      success: false,
      data: null,
      message: "Too many requests, please try again later."
    });
  },
};

export const apiLimiter = rateLimit({
  // TODO: general limit for all /api routes
  ...commonOptions,
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: env.RATE_LIMIT_MAX,
});

// Separate instances = separate counters: uploading a few photos shouldn't
// use up your mission-creation allowance.
export const missionCreateLimiter = rateLimit({
  ...commonOptions,
  windowMs: 60 * 60 * 1000,
  limit: 20,
});

export const uploadLimiter = rateLimit({
  ...commonOptions,
  windowMs: 60 * 60 * 1000,
  limit: 30,
});

export const reportLimiter = rateLimit({
  // TODO: e.g. 10 reports per hour — stops people from mass-reporting.
  ...commonOptions,
  windowMs: 60*60*1000,
  limit: 10,  
});
