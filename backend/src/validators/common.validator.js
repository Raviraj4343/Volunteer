/**
 * validators/common.validator.js — small reusable Zod pieces that other
 * validators build on (ids, pagination, coordinates).
 *
 * Connects to: every other file in validators/, middlewares/validate.js.
 */
import { z } from "zod";
import mongoose from "mongoose";
import { PAGINATION } from "../config/constants.js";

// A 24-character hex MongoDB ObjectId. Checking ids here turns "CastError"
// crashes into clean 422 responses. (mongoose.isValidObjectId also accepts any
// 12-character string, so a regex is stricter.)
export const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

// Params for routes like /missions/:id
export const idParams = z.object({ id: objectId });

// ?page=&limit= (z.coerce because query strings are always strings)
export const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(PAGINATION.MAX_LIMIT)
    .default(PAGINATION.DEFAULT_LIMIT),
});

// { lat, lng } for query strings or JSON bodies
export const latLng = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});
