/**
 * validators/rating.validator.js — rules for rating fellow members after a mission.
 *
 * Connects to: routes/mission.routes.js (POST /missions/:id/ratings), common.validator.js.
 */
import { z } from "zod";
import { objectId } from "./common.validator.js";

// POST /missions/:id/ratings — rate several members at once
export const submitRatingsBody = z
  .object({
    ratings: z
      .array(
        z
          .object({
            rateeId: objectId,
            score: z.number().int().min(1).max(5),
            showedUp: z.boolean(),
            comment: z.string().trim().max(300).optional().default(""),
          })
          .strict()
      )
      .min(1)
      .max(50)
      .superRefine((ratings, ctx) => {
        // The same person twice in one request makes no sense.
        const seen = new Set();
        ratings.forEach((r, i) => {
          if (seen.has(r.rateeId)) {
            ctx.addIssue({ code: "custom", path: [i, "rateeId"], message: "You rated this person twice." });
          }
          seen.add(r.rateeId);
        });
      }),
  })
  .strict();
