/**
 * validators/user.validator.js — input rules for profile endpoints.
 *
 * Connects to: routes/user.routes.js, validators/common.validator.js.
 */
import { z } from "zod";
import { idParams, latLng } from "./common.validator.js";

export const userIdParams = idParams;

// PATCH /users/me
// Only fields a user may edit themselves. name/avatar come from Clerk (via the webhook).
// .strict() rejects anything else, so { "role": "admin" } or { "stats": … } → 422.
export const updateMeBody = z
  .object({
    bio: z.string().trim().max(280),
    city: z.string().trim().max(60),
    homeLocation: latLng.nullable(), // null = remove it
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Nothing to update");
