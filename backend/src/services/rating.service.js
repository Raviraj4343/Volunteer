/**
 * services/rating.service.js — post-mission ratings and the reliability score.
 *
 * Connects to: models/Rating.js, models/Mission.js, models/User.js,
 * services/notification.service.js, services/user.service.js (evaluateBadges).
 * Used by: controllers/rating.controller.js.
 */
import mongoose from "mongoose";
import { Rating } from "../models/Rating.js";
import { Mission } from "../models/Mission.js";
import { User } from "../models/User.js";
import { ApiError } from "../utils/ApiError.js";
import { notify } from "./notification.service.js";
import { buildMeta } from "../utils/pagination.js";

const idOf = (v) => String(v?._id ?? v);

export async function submitRatings(missionId, rater, ratings) {
  const mission = await Mission.findOne({ _id: missionId, isHidden: false }).lean();
  if (!mission) throw ApiError.notFound("This mission doesn't exist or was removed.");
  if (mission.status === "cancelled") throw ApiError.conflict("This mission was cancelled.");

  const endsAt = new Date(mission.startsAt).getTime() + mission.durationHours * 3600 * 1000;
  if (mission.status !== "completed" && Date.now() < endsAt) {
    throw ApiError.conflict("You can rate your crew after the mission ends.");
  }

  // The rater and everyone they rate must be members, and nobody rates themselves.
  const members = new Set(mission.members.map(idOf));
  if (!members.has(idOf(rater._id))) throw ApiError.forbidden("Only members can rate this mission.");
  for (const r of ratings) {
    if (r.rateeId === idOf(rater._id)) throw ApiError.badRequest("You can't rate yourself.");
    if (!members.has(r.rateeId)) throw ApiError.badRequest("You can only rate people who were in this mission.");
  }

  const already = await Rating.exists({
    mission: missionId,
    rater: rater._id,
    ratee: { $in: ratings.map((r) => r.rateeId) },
  });
  if (already) throw ApiError.conflict("You've already rated some of these people.");

  // A duplicate sneaking in at the same moment still hits the unique index → 409 in errorHandler.
  await Rating.insertMany(
    ratings.map((r) => ({
      mission: missionId,
      rater: rater._id,
      ratee: r.rateeId,
      score: r.score,
      showedUp: r.showedUp,
      comment: r.comment,
    }))
  );

  for (const r of ratings) {
    if (!r.showedUp) await User.updateOne({ _id: r.rateeId }, { $inc: { "stats.noShows": 1 } });
    await recalculateReliability(r.rateeId);
    // Don't reveal who gave which score.
    await notify(r.rateeId, {
      type: "rating_received",
      title: "Someone from your crew rated you",
      body: mission.title,
      link: "/profile",
    });
  }
}

// Bayesian average: everyone starts as if they had PRIOR_COUNT perfect ratings,
// so one bad rating doesn't wreck a new member's score.
const PRIOR_COUNT = 3;

/**
 * Reliability (1–5) = 60% average score + 40% show-up rate, both Bayesian-smoothed.
 * Example: 4 ratings, scores 5,4,5,3 (sum 17), 3 of 4 showed up:
 *   score   = (3·5 + 17) / (3 + 4) = 4.57
 *   showUp  = (3·1 + 3)  / (3 + 4) = 0.857 → ×5 = 4.29
 *   reliability = 0.6·4.57 + 0.4·4.29 = 4.46 → 4.5
 */
export async function recalculateReliability(userId) {
  const [agg] = await Rating.aggregate([
    { $match: { ratee: new mongoose.Types.ObjectId(String(userId)) } },
    {
      $group: {
        _id: null,
        sum: { $sum: "$score" },
        count: { $sum: 1 },
        shows: { $sum: { $cond: ["$showedUp", 1, 0] } },
      },
    },
  ]);
  const { sum = 0, count = 0, shows = 0 } = agg ?? {};

  const score = (PRIOR_COUNT * 5 + sum) / (PRIOR_COUNT + count);
  const showUpRate = (PRIOR_COUNT + shows) / (PRIOR_COUNT + count);
  const raw = 0.6 * score + 0.4 * showUpRate * 5;
  const average = Math.min(5, Math.max(1, Math.round(raw * 10) / 10));

  await User.updateOne(
    { _id: userId },
    { $set: { "reliability.average": average, "reliability.count": count } }
  );
  return { average, count };
}

/** Recent ratings someone received. The rater stays anonymous. */
export async function getRatingsForUser(userId, { page, limit, skip }) {
  const filter = { ratee: userId };
  const [ratings, total] = await Promise.all([
    Rating.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate("mission", "title category")
      .lean(),
    Rating.countDocuments(filter),
  ]);

  const items = ratings.map((r) => ({
    id: idOf(r._id),
    score: r.score,
    showedUp: r.showedUp,
    comment: r.comment,
    mission: r.mission ? { id: idOf(r.mission._id), title: r.mission.title, category: r.mission.category } : null,
    createdAt: r.createdAt,
  }));
  return { items, meta: buildMeta({ page, limit, total }) };
}
