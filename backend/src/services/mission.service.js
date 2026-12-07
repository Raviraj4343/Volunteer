/**
 * services/mission.service.js — the heart of the backend: nearby search,
 * filters, pagination, CRUD, join/leave, check-in.
 *
 * Connects to: models/Mission.js, models/User.js, services/chat.service.js (system messages),
 * services/notification.service.js, services/user.service.js (hidden users, badges),
 * utils/geo.js, utils/dates.js, utils/pagination.js, utils/serialize.js, utils/ApiError.js.
 * Used by: controllers/mission.controller.js.
 *
 * Reference behaviour (same logic, in the browser):
 *   frontend/src/services/api/mock/adapter.js → GET /missions, join, leave
 */
import mongoose from "mongoose";
import { Mission } from "../models/Mission.js";
import { User } from "../models/User.js";
import { Rating } from "../models/Rating.js";
import { ApiError } from "../utils/ApiError.js";
import {
  toPoint,
  fromPoint,
  kmToMeters,
  metersToKm,
  distanceKmBetween,
  distanceMetersBetween,
} from "../utils/geo.js";
import { dateRangeFor } from "../utils/dates.js";
import { buildMeta } from "../utils/pagination.js";
import { toMissionDTO, idOf } from "../utils/serialize.js";
import { getHiddenUserIds, evaluateBadges } from "./user.service.js";
import { notify, notifyMany } from "./notification.service.js";
import { createSystemMessage } from "./chat.service.js";
import { isOwnUpload, deleteImage } from "./upload.service.js";
import { CHECK_IN_WINDOW_MINUTES } from "../config/constants.js";

// Only the public fields toPublicUser() needs. Never load email/clerkId for other people.
const USER_FIELDS = "name avatarUrl city bio reliability";
const NOT_FOUND = "This mission doesn't exist or was removed.";

const sameId = (a, b) => idOf(a) === idOf(b);
const isHidden = (hiddenIds, userId) => hiddenIds.some((h) => sameId(h, userId));

/** "(dsa)" → "\\(dsa\\)" so user text can't break (or abuse) a RegExp. */
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Turns validated query params into a MongoDB filter object (no geo part). */
export function buildMissionFilter({ category = "all", date = "any", q }, hiddenUserIds = []) {
  const filter = {
    status: "upcoming",
    isHidden: false,
    ...dateRangeFor(date), // → { startsAt: { $gte, $lte } }
  };

  if (category !== "all") filter.category = category;
  if (hiddenUserIds.length) filter.host = { $nin: hiddenUserIds };

  if (q) {
    const regex = new RegExp(escapeRegex(q), "i");
    filter.$or = [
      { title: regex },
      { description: regex },
      { "location.area": regex },
      { tags: regex },
    ];
  }

  return filter;
}

/**
 * Loads the first 4 members of every mission in ONE query (for the avatar stack),
 * instead of populating every member of every mission.
 */
async function loadPreviews(missions) {
  const firstFour = missions.map((m) => (m.members ?? []).slice(0, 4));
  const ids = [...new Set(firstFour.flat().map(idOf))];
  const users = await User.find({ _id: { $in: ids } }).select(USER_FIELDS).lean();
  const byId = new Map(users.map((u) => [idOf(u), u]));
  return firstFour.map((list) => list.map((id) => byId.get(idOf(id))).filter(Boolean));
}

/** Turns a page of lean missions into DTOs: populates hosts + member previews. */
async function toListDTOs(missions, viewerId) {
  // Aggregation results aren't Mongoose documents, so populate through the model.
  await Mission.populate(missions, { path: "host", select: USER_FIELDS, options: { lean: true } });
  const previews = await loadPreviews(missions);

  return missions.map((m, i) =>
    toMissionDTO(m, {
      viewerId,
      previewUsers: previews[i],
      distanceKm: m.distanceMeters === undefined ? null : metersToKm(m.distanceMeters),
    })
  );
}

/** Fresh copy of one mission as the details page shows it (after a write). */
async function loadMissionDTO(id, viewerId, extra = {}) {
  const mission = await Mission.findById(id)
    .populate("host", USER_FIELDS)
    .populate("members", USER_FIELDS)
    .lean();
  if (!mission) throw ApiError.notFound(NOT_FOUND);
  return toMissionDTO(mission, { viewerId, includeMembers: true, ...extra });
}

/**
 * GET /missions — nearby list with filters + pagination.
 * Returns { items, total, meta } — the frontend reads `items` and `total`.
 */
export async function listMissions(query, viewer) {
  const { lat, lng, distance = "10", page, limit, skip } = query;
  const hidden = await getHiddenUserIds(viewer._id);
  const filter = buildMissionFilter(query, hidden);

  let missions;
  let total;

  if (lat !== undefined && lng !== undefined) {
    // $geoNear must be the FIRST stage and needs the 2dsphere index.
    // It adds distanceMeters to every result. Filters go INSIDE it (query).
    const geoNear = {
      near: toPoint({ lat, lng }),
      key: "location.point",
      distanceField: "distanceMeters",
      query: filter,
      spherical: true,
    };
    if (distance !== "any") geoNear.maxDistance = kmToMeters(distance);

    // $facet runs two pipelines on the same results: one page of items + the total count.
    const [result] = await Mission.aggregate([
      { $geoNear: geoNear },
      { $sort: { urgent: -1, distanceMeters: 1, _id: 1 } },
      { $facet: { items: [{ $skip: skip }, { $limit: limit }], total: [{ $count: "count" }] } },
    ]);
    missions = result.items;
    total = result.total[0]?.count ?? 0;
  } else {
    // No location: no distance filter, soonest first.
    [missions, total] = await Promise.all([
      Mission.find(filter).sort({ urgent: -1, startsAt: 1, _id: 1 }).skip(skip).limit(limit).lean(),
      Mission.countDocuments(filter),
    ]);
  }

  const items = await toListDTOs(missions, viewer._id);
  return { items, total, meta: buildMeta({ page, limit, total }) };
}

export async function getMissionById(id, viewer, origin) {
  const mission = await Mission.findOne({ _id: id, isHidden: false })
    .populate("host", USER_FIELDS)
    .populate("members", USER_FIELDS)
    .lean(); // .lean() = plain objects: faster for read-only queries
  if (!mission) throw ApiError.notFound(NOT_FOUND);

  // Missions by someone you blocked (or who blocked you) look like they don't exist.
  const hidden = await getHiddenUserIds(viewer._id);
  if (isHidden(hidden, mission.host?._id)) throw ApiError.notFound(NOT_FOUND);

  const distanceKm = origin ? distanceKmBetween(origin, fromPoint(mission.location.point)) : null;
  const dto = toMissionDTO(mission, { viewerId: viewer._id, distanceKm, includeMembers: true });

  // Lets the frontend hide "Rate your crew" once you've rated (only members can rate).
  dto.hasRated = dto.isMember ? Boolean(await Rating.exists({ mission: mission._id, rater: viewer._id })) : false;
  return dto;
}

/** Every photo must be one this user uploaded (so nobody can point at, or later delete, someone else's). */
function assertOwnImages(images = [], userId) {
  if (images.some((image) => !isOwnUpload(image, userId))) {
    throw ApiError.badRequest("Please upload the photos again.");
  }
  const ids = images.map((image) => image.publicId);
  if (new Set(ids).size !== ids.length) throw ApiError.badRequest("The same photo was added twice.");
}

/** All photos a mission holds, including the legacy coverImage of older missions. */
const publicIdsOf = (mission) =>
  new Set([...(mission.images ?? []).map((i) => i.publicId), mission.coverImage?.publicId].filter(Boolean));

export async function createMission(data, host) {
  const { location, ...fields } = data;
  assertOwnImages(fields.images, host._id);
  fields.coverImage = fields.images?.[0]; // the first photo is the cover

  // The host is the first member. host/members come from the server, never from the body.
  const mission = await Mission.create({
    ...fields,
    location: {
      name: location.name,
      area: location.area,
      city: location.city,
      point: toPoint(location),
    },
    host: host._id,
    members: [host._id],
  });

  // NOTE: these extra writes aren't in a transaction, so if one fails the mission
  // still exists. Later, look up "mongoose transactions session" (Atlas supports them).
  await Promise.all([
    User.updateOne({ _id: host._id }, { $inc: { "stats.missionsHosted": 1 } }),
    createSystemMessage(mission._id, `Mission created by ${host.name}`),
  ]);
  await evaluateBadges(host._id); // first mission hosted → "Organiser"

  return loadMissionDTO(mission._id, host._id);
}

/** Loads a mission the user may manage (host or admin), or throws. */
async function getManageableMission(id, user) {
  const mission = await Mission.findOne({ _id: id, isHidden: false });
  if (!mission) throw ApiError.notFound(NOT_FOUND);

  const isHost = sameId(mission.host, user._id);
  if (!isHost && user.role !== "admin") throw ApiError.forbidden("Only the host can change this mission.");
  if (mission.status !== "upcoming") {
    throw ApiError.conflict("This mission has already ended or been cancelled.");
  }
  return mission;
}

/** Everyone in the mission except `userId`. */
const otherMembers = (mission, userId) => mission.members.filter((m) => !sameId(m, userId));

export async function updateMission(id, updates, user) {
  const mission = await getManageableMission(id, user);

  if (updates.spotsTotal !== undefined && updates.spotsTotal < mission.members.length) {
    throw ApiError.conflict(
      `Can't go below the ${mission.members.length} people already joined.`
    );
  }

  const { location, ...fields } = updates;
  const oldImageIds = publicIdsOf(mission);
  if (fields.images) {
    // Photos the mission already has are fine; new ones must be the host's own uploads.
    assertOwnImages(fields.images.filter((image) => !oldImageIds.has(image.publicId)), mission.host);
    const ids = fields.images.map((image) => image.publicId);
    if (new Set(ids).size !== ids.length) throw ApiError.badRequest("The same photo was added twice.");
    fields.coverImage = fields.images[0] ?? undefined;
  }
  mission.set(fields);
  if (location) {
    mission.set("location", {
      name: location.name,
      area: location.area,
      city: location.city,
      point: toPoint(location),
    });
  }
  await mission.save(); // save() runs the schema validators
  if (fields.images) {
    // Delete photos the host removed (after saving, so a failed save loses nothing).
    const kept = publicIdsOf(mission);
    await Promise.all([...oldImageIds].filter((id) => !kept.has(id)).map(deleteImage));
  }

  const others = otherMembers(mission, user._id);
  if (others.length) {
    await notifyMany(others, {
      type: "mission_updated",
      title: "A mission you joined was updated",
      body: mission.title,
      link: `/missions/${id}`,
      actor: user._id,
    });
  }

  return loadMissionDTO(id, user._id);
}

/** Cancelling (not deleting) keeps members' history and the chat intact. */
export async function cancelMission(id, user, reason) {
  const mission = await getManageableMission(id, user);

  mission.status = "cancelled";
  mission.cancelledReason = reason || null;
  await mission.save();

  await createSystemMessage(
    mission._id,
    `${user.name} cancelled this mission${reason ? `: ${reason}` : "."}`
  );

  const others = otherMembers(mission, user._id);
  if (others.length) {
    await notifyMany(others, {
      type: "mission_cancelled",
      title: "A mission you joined was cancelled",
      body: reason ? `${mission.title}: ${reason}` : mission.title,
      link: `/missions/${id}`,
      actor: user._id,
    });
  }

  return loadMissionDTO(id, user._id);
}

export async function joinMission(id, user) {
  const mission = await Mission.findOne({ _id: id, isHidden: false })
    .select("host members status title")
    .lean();
  if (!mission) throw ApiError.notFound(NOT_FOUND);

  const hidden = await getHiddenUserIds(user._id);
  if (isHidden(hidden, mission.host)) throw ApiError.notFound(NOT_FOUND);

  // Already in? Joining twice is not an error, just return the mission.
  if (mission.members.some((m) => sameId(m, user._id))) return loadMissionDTO(id, user._id);
  if (mission.status !== "upcoming") throw ApiError.conflict("This mission is no longer open to join.");

  // ONE atomic update: the "is there a spot?" check and the add happen together
  // inside MongoDB, so two people can't both take the last spot (race condition).
  const joined = await Mission.findOneAndUpdate(
    {
      _id: id,
      status: "upcoming",
      isHidden: false,
      members: { $ne: user._id },
      $expr: { $lt: [{ $size: "$members" }, "$spotsTotal"] },
    },
    { $addToSet: { members: user._id } },
    { returnDocument: "after", projection: { _id: 1 } }
  );

  if (!joined) {
    // Lost the race: either the last spot went, or this user joined in another tab.
    const alreadyIn = await Mission.exists({ _id: id, members: user._id });
    if (alreadyIn) return loadMissionDTO(id, user._id);
    throw ApiError.conflict("Sorry, this mission just filled up.");
  }

  await User.updateOne({ _id: user._id }, { $inc: { "stats.missionsJoined": 1 } });
  await notify(mission.host, {
    type: "mission_joined",
    title: `${user.name} joined your mission`,
    body: mission.title,
    link: `/missions/${id}`,
    actor: user._id,
  });
  await createSystemMessage(id, `${user.name} joined the mission`);

  return loadMissionDTO(id, user._id);
}

export async function leaveMission(id, user) {
  const mission = await Mission.findOne({ _id: id, isHidden: false })
    .select("host members status title")
    .lean();
  if (!mission) throw ApiError.notFound(NOT_FOUND);

  if (sameId(mission.host, user._id)) {
    throw ApiError.conflict("Hosts can't leave their own mission. Cancel it instead.");
  }
  // Not in it? Nothing to do.
  if (!mission.members.some((m) => sameId(m, user._id))) return loadMissionDTO(id, user._id);
  if (mission.status !== "upcoming") {
    throw ApiError.conflict("This mission has already ended or been cancelled.");
  }

  const { modifiedCount } = await Mission.updateOne(
    { _id: id, members: user._id },
    { $pull: { members: user._id } }
  );

  if (modifiedCount) {
    // The filter stops the counter going below 0.
    await User.updateOne(
      { _id: user._id, "stats.missionsJoined": { $gt: 0 } },
      { $inc: { "stats.missionsJoined": -1 } }
    );
    await notify(mission.host, {
      type: "mission_left",
      title: `${user.name} left your mission`,
      body: mission.title,
      link: `/missions/${id}`,
      actor: user._id,
    });
    await createSystemMessage(id, `${user.name} left the mission`);
    // TODO (your design decision): leaving < 24h before the start could lower reliability.
  }

  return loadMissionDTO(id, user._id);
}

// How close (in meters) a member must be to the mission to check in.
const CHECK_IN_RADIUS_M = 300;
const MINUTE = 60 * 1000;

export async function checkIn(id, user, { lat, lng }) {
  const mission = await Mission.findOne({ _id: id, isHidden: false }).lean();
  if (!mission) throw ApiError.notFound(NOT_FOUND);
  if (!mission.members.some((m) => sameId(m, user._id))) {
    throw ApiError.forbidden("Only members can check in.");
  }
  if (mission.status === "cancelled") throw ApiError.conflict("This mission was cancelled.");

  // Check-in opens a little before the start and closes a while after it.
  const now = Date.now();
  const start = new Date(mission.startsAt).getTime();
  if (now < start - CHECK_IN_WINDOW_MINUTES.BEFORE * MINUTE) {
    throw ApiError.conflict(`Check-in opens ${CHECK_IN_WINDOW_MINUTES.BEFORE} minutes before the start.`);
  }
  if (now > start + CHECK_IN_WINDOW_MINUTES.AFTER * MINUTE) {
    throw ApiError.conflict("Check-in for this mission has closed.");
  }

  // Never trust the client's word that they "were there": check the distance here.
  const meters = distanceMetersBetween({ lat, lng }, fromPoint(mission.location.point));
  if (meters > CHECK_IN_RADIUS_M) {
    throw ApiError.conflict(
      `You need to be at the mission location to check in (you're about ${Math.round(meters)} m away).`
    );
  }

  // Atomic: the filter only matches if they haven't checked in yet, so a double tap can't count twice.
  const { modifiedCount } = await Mission.updateOne(
    { _id: id, "checkIns.user": { $ne: user._id } },
    { $push: { checkIns: { user: user._id, at: new Date() } } }
  );
  if (!modifiedCount) throw ApiError.conflict("You've already checked in.");

  await User.updateOne(
    { _id: user._id },
    { $inc: { "stats.hoursContributed": mission.durationHours, "stats.missionsCompleted": 1 } }
  );
  await evaluateBadges(user._id);

  return loadMissionDTO(id, user._id);
}

/** Missions the user joined or hosts (Chats list + Profile history). */
export async function listMyMissions(user, { scope = "upcoming", page, limit, skip }) {
  // Same 2-hour grace as the main list: a mission that just started is still "upcoming".
  const cutoff = new Date(Date.now() - 2 * 60 * 60 * 1000);
  const filter = {
    members: user._id,
    isHidden: false,
    ...(scope === "upcoming"
      ? { startsAt: { $gte: cutoff }, status: { $in: ["upcoming", "ongoing"] } }
      : { $or: [{ startsAt: { $lt: cutoff } }, { status: { $in: ["completed", "cancelled"] } }] }),
  };
  const sort = scope === "upcoming" ? { startsAt: 1, _id: 1 } : { startsAt: -1, _id: 1 };

  const [missions, total] = await Promise.all([
    Mission.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Mission.countDocuments(filter),
  ]);

  const items = await toListDTOs(missions, user._id);
  return { items, total, meta: buildMeta({ page, limit, total }) };
}

/**
 * Marks missions as "completed" once they end, and asks members to rate each other.
 * Runs on a timer started in server.js. Returns how many missions it completed.
 */
export async function completeFinishedMissions(now = new Date()) {
  // "Ended" = startsAt + durationHours is in the past. That needs two fields, so use $expr.
  const ended = {
    status: "upcoming",
    $expr: { $lt: [{ $add: ["$startsAt", { $multiply: ["$durationHours", 3600 * 1000] }] }, now] },
  };
  const missions = await Mission.find(ended).select("_id title members").limit(500).lean();
  if (!missions.length) return 0;

  // status: "upcoming" again in the filter, in case a host cancelled in the meantime.
  await Mission.updateMany(
    { _id: { $in: missions.map((m) => m._id) }, status: "upcoming" },
    { $set: { status: "completed" } }
  );

  for (const mission of missions) {
    if (mission.members.length < 2) continue; // nobody to rate
    await notifyMany(mission.members, {
      type: "mission_reminder",
      title: "How did it go? Rate your crew",
      body: mission.title,
      link: `/missions/${mission._id}`,
    });
  }
  return missions.length;
}
