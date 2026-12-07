/**
 * services/study.service.js — study-mate profiles and matching.
 *
 * Connects to: models/StudyProfile.js, services/user.service.js (hidden users),
 * utils/geo.js, utils/pagination.js, utils/serialize.js.
 * Used by: controllers/study.controller.js.
 */
import { StudyProfile } from "../models/StudyProfile.js";
import { ApiError } from "../utils/ApiError.js";
import { toPoint, fromPoint, distanceKmBetween } from "../utils/geo.js";
import { buildMeta } from "../utils/pagination.js";
import { toPublicUser, idOf } from "../utils/serialize.js";
import { STUDY_LEVELS } from "../config/constants.js";
import { getHiddenUserIds } from "./user.service.js";

// Matching is scored in JavaScript over at most this many candidates. Plenty for a
// city-sized app; past that, move the scoring into an aggregation pipeline.
const MAX_CANDIDATES = 500;

/** Study profile as the frontend sees it: location as { lat, lng }. */
function toProfileDTO(profile) {
  if (!profile) return null;
  return {
    id: idOf(profile),
    subjects: profile.subjects,
    exam: profile.exam ?? "",
    level: profile.level,
    availability: profile.availability ?? [],
    mode: profile.mode,
    location: fromPoint(profile.location),
    bio: profile.bio ?? "",
    isActive: profile.isActive,
    updatedAt: profile.updatedAt,
  };
}

export async function getMyStudyProfile(userId) {
  // May be null: the frontend then shows "set up your profile".
  return toProfileDTO(await StudyProfile.findOne({ user: userId }).lean());
}

export async function upsertStudyProfile(userId, data) {
  const { location, ...fields } = data;
  const update = { $set: fields };
  if (location) update.$set.location = toPoint(location);
  else update.$unset = { location: "" };

  // PUT = "create or replace": an upsert. (The model's pre-hook fills subjectsLower.)
  const profile = await StudyProfile.findOneAndUpdate({ user: userId }, update, {
    upsert: true,
    returnDocument: "after",
    runValidators: true,
  }).lean();
  return toProfileDTO(profile);
}

const lower = (s) => s.trim().toLowerCase();
const slotKeys = (availability = []) => new Set(availability.flatMap((a) => a.slots.map((s) => `${a.day}:${s}`)));

/**
 * Simple, explainable score:
 *   same exam            +40
 *   each shared subject  +15
 *   same level           +15  (adjacent level +5)
 *   overlapping slots    +5 each (max +25)
 *   in person            closer = better (up to +10)
 */
function scoreMatch(me, them, { distanceKm }) {
  let score = 0;
  const reasons = [];

  if (me.exam && them.exam && lower(me.exam) === lower(them.exam)) {
    score += 40;
    reasons.push(`Both preparing for ${them.exam}`);
  }

  const mySubjects = new Set(me.subjects.map(lower));
  const shared = them.subjects.filter((s) => mySubjects.has(lower(s)));
  if (shared.length) {
    score += 15 * shared.length;
    reasons.push(`Both studying ${shared.join(", ")}`);
  }

  const gap = Math.abs(STUDY_LEVELS.indexOf(me.level) - STUDY_LEVELS.indexOf(them.level));
  if (gap === 0) {
    score += 15;
    reasons.push(`Same level (${them.level})`);
  } else if (gap === 1) {
    score += 5;
  }

  const mySlots = slotKeys(me.availability);
  const overlap = [...slotKeys(them.availability)].filter((k) => mySlots.has(k)).length;
  if (overlap) {
    score += Math.min(overlap * 5, 25);
    reasons.push(`${overlap} free time slot${overlap > 1 ? "s" : ""} in common`);
  }

  if (distanceKm != null) {
    score += Math.max(0, Math.round(10 - distanceKm));
    reasons.push(`${distanceKm} km away`);
  }

  return { score, reasons };
}

/** Finds other students who fit well, best first. */
export async function findMatches(userId, query) {
  const mine = await StudyProfile.findOne({ user: userId }).lean();
  if (!mine) throw ApiError.badRequest("Create your study profile first.");

  // Query filters override my own profile (e.g. "show me people for this other subject").
  const me = {
    ...mine,
    subjects: query.subject ? [query.subject] : mine.subjects,
    exam: query.exam ?? mine.exam,
    level: query.level ?? mine.level,
  };

  const hidden = await getHiddenUserIds(userId);
  const sameTopic = [{ subjectsLower: { $in: me.subjects.map(lower) } }];
  if (me.exam) sameTopic.push({ exam: new RegExp(`^${me.exam.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") });

  const candidates = await StudyProfile.find({
    user: { $nin: [userId, ...hidden] },
    isActive: true,
    $or: sameTopic,
  })
    .sort({ updatedAt: -1 })
    .limit(MAX_CANDIDATES)
    .populate({ path: "user", select: "name avatarUrl city bio reliability isBanned deletedAt" })
    .lean();

  const myPoint = fromPoint(mine.location);
  const maxKm = query.distance === "any" ? Infinity : Number(query.distance ?? 10);

  const scored = [];
  for (const them of candidates) {
    if (!them.user || them.user.isBanned || them.user.deletedAt) continue;

    // In person only works if both are open to it, and they're close enough.
    const bothInPerson = me.mode !== "online" && them.mode !== "online";
    const distanceKm = bothInPerson ? distanceKmBetween(myPoint, fromPoint(them.location)) : null;
    if (me.mode === "in_person") {
      if (!bothInPerson || distanceKm == null || distanceKm > maxKm) continue;
    }
    // If I only study online, they must be OK with online too.
    if (me.mode === "online" && them.mode === "in_person") continue;

    const { score, reasons } = scoreMatch(me, them, { distanceKm });
    scored.push({ user: toPublicUser(them.user), profile: toProfileDTO(them), score, reasons, distanceKm });
  }

  scored.sort((a, b) => b.score - a.score || (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
  const { page, limit, skip } = query;
  return {
    items: scored.slice(skip, skip + limit),
    meta: buildMeta({ page, limit, total: scored.length }),
  };
}
