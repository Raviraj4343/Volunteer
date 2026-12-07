/**
 * validators/mission.validator.js — input rules for mission endpoints.
 *
 * Connects to: routes/mission.routes.js (validate({...})), config/constants.js,
 * validators/common.validator.js.
 * Must accept exactly what the frontend sends — see:
 *   frontend/src/services/api/index.js (missionsApi)
 *   frontend/src/config/site.js        (DISTANCE_OPTIONS, DATE_OPTIONS)
 */
import { z } from "zod";
import { MISSION_CATEGORIES, DATE_FILTERS, DISTANCE_FILTERS_KM, STUDY_LEVELS, MAX_MISSION_IMAGES } from "../config/constants.js";
import { idParams, paginationQuery } from "./common.validator.js";

const lat = z.coerce.number().min(-90).max(90);
const lng = z.coerce.number().min(-180).max(180);

/** lat and lng must come together, or not at all. */
const bothOrNeither = (v) => (v.lat === undefined) === (v.lng === undefined);
const bothOrNeitherError = { message: "Send both lat and lng, or neither.", path: ["lat"] };

// GET /missions?category=&distance=&date=&q=&lat=&lng=&page=&limit=
export const listMissionsQuery = paginationQuery
  .extend({
    category: z.enum(["all", ...MISSION_CATEGORIES]).default("all"),
    distance: z.enum(DISTANCE_FILTERS_KM).default("10"), // km as a string, "any" = no limit
    date: z.enum(DATE_FILTERS).default("any"),
    q: z.string().trim().max(100).optional(),
    lat: lat.optional(),
    lng: lng.optional(),
  })
  .refine(bothOrNeither, bothOrNeitherError);

// GET /missions/:id?lat=&lng=
export const missionIdParams = idParams;
export const missionDetailsQuery = z
  .object({ lat: lat.optional(), lng: lng.optional() })
  .refine(bothOrNeither, bothOrNeitherError);

// GET /missions/mine?scope=upcoming|past&page=&limit=
export const myMissionsQuery = paginationQuery.extend({
  scope: z.enum(["upcoming", "past"]).default("upcoming"),
});

const shortText = (max) => z.string().trim().min(1).max(max);

const locationBody = z.object({
  name: shortText(120),
  area: z.string().trim().max(80).optional().default(""),
  city: shortText(60),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

// POST /missions
// .strict() rejects unknown fields, so nobody can send { host: "someone-else" } or { members: [...] }.
export const createMissionBody = z
  .object({
    title: z.string().trim().min(5, "Title needs at least 5 characters").max(100),
    description: z.string().trim().max(2000).optional().default(""),
    category: z.enum(MISSION_CATEGORIES),
    location: locationBody,
    startsAt: z.coerce.date().refine((d) => d > new Date(), "Pick a future date"),
    durationHours: z.number().min(0.5).max(24),
    spotsTotal: z.number().int().min(2).max(500),
    requirements: z.array(shortText(120)).max(10).default([]),
    tags: z.array(shortText(30)).max(8).default([]),
    urgent: z.boolean().default(false),
    study: z
      .object({
        subject: shortText(80),
        exam: z.string().trim().max(80).optional(),
        level: z.enum(STUDY_LEVELS),
      })
      .optional(),
    // Upload each photo first (POST /uploads/image), then send them here. The first is the cover.
    images: z
      .array(z.object({ url: z.url(), publicId: shortText(200) }))
      .max(MAX_MISSION_IMAGES, `Add up to ${MAX_MISSION_IMAGES} photos.`)
      .default([]),
  })
  .strict();

// PATCH /missions/:id — every field optional. (The service checks that
// spotsTotal doesn't drop below the number of people already joined.)
// Built from the same fields WITHOUT .default(), so a missing field means "don't change it"
// instead of "reset to the default".
export const updateMissionBody = z
  .object({
    title: createMissionBody.shape.title,
    description: z.string().trim().max(2000),
    category: createMissionBody.shape.category,
    location: locationBody,
    startsAt: createMissionBody.shape.startsAt,
    durationHours: createMissionBody.shape.durationHours,
    spotsTotal: createMissionBody.shape.spotsTotal,
    requirements: z.array(shortText(120)).max(10),
    tags: z.array(shortText(30)).max(8),
    urgent: z.boolean(),
    study: createMissionBody.shape.study,
    images: createMissionBody.shape.images.unwrap(), // [] removes every photo
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Nothing to update");

// DELETE /missions/:id  { reason? }  (the body itself is optional)
export const cancelMissionBody = z
  .object({ reason: z.string().trim().max(300).optional() })
  .strict()
  .optional();

// POST /missions/:id/check-in
// The member's current position. The service checks they're within ~300 m of the mission.
export const checkInBody = z
  .object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  })
  .strict();
