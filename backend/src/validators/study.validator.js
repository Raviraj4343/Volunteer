/**
 * validators/study.validator.js — input rules for study-mate finder.
 *
 * Connects to: routes/study.routes.js, config/constants.js.
 */
import { z } from "zod";
import { STUDY_LEVELS, WEEKDAYS, TIME_SLOTS, DISTANCE_FILTERS_KM } from "../config/constants.js";
import { paginationQuery, latLng } from "./common.validator.js";

// PUT /study/profile
export const upsertStudyProfileBody = z
  .object({
    subjects: z.array(z.string().trim().min(1).max(60)).min(1).max(10),
    exam: z.string().trim().max(80).optional().default(""),
    level: z.enum(STUDY_LEVELS),
    availability: z
      .array(z.object({ day: z.enum(WEEKDAYS), slots: z.array(z.enum(TIME_SLOTS)).min(1) }).strict())
      .max(7)
      .default([]),
    mode: z.enum(["in_person", "online", "either"]).default("either"),
    location: latLng.optional(),
    bio: z.string().trim().max(280).optional().default(""),
    isActive: z.boolean().optional().default(true),
  })
  .strict()
  .superRefine((v, ctx) => {
    // "Required only if…" rules need superRefine.
    if (v.mode === "in_person" && !v.location) {
      ctx.addIssue({ code: "custom", path: ["location"], message: "Add your location to study in person." });
    }
    const days = v.availability.map((a) => a.day);
    if (new Set(days).size !== days.length) {
      ctx.addIssue({ code: "custom", path: ["availability"], message: "Each day can only appear once." });
    }
  });

// GET /study/matches?subject=&exam=&level=&distance=&page=&limit=
// Optional filters that override the user's own profile.
export const studyMatchesQuery = paginationQuery.extend({
  subject: z.string().trim().max(60).optional(),
  exam: z.string().trim().max(80).optional(),
  level: z.enum(STUDY_LEVELS).optional(),
  distance: z.enum(DISTANCE_FILTERS_KM).default("10"), // only used for in-person matching
});
