/**
 * validators/admin.validator.js — rules for moderation endpoints.
 *
 * Connects to: routes/admin.routes.js, config/constants.js.
 */
import { z } from "zod";
import { REPORT_STATUSES } from "../config/constants.js";
import { paginationQuery } from "./common.validator.js";

// GET /admin/reports?status=open&page=1
export const listReportsQuery = paginationQuery.extend({
  status: z.enum(REPORT_STATUSES).default("open"),
});

// PATCH /admin/reports/:id
export const resolveReportBody = z
  .object({
    status: z.enum(["reviewing", "actioned", "dismissed"]),
    resolutionNote: z.string().trim().max(500).optional(),
    action: z.enum(["none", "hide_mission", "ban_user", "delete_message"]).default("none"),
  })
  .strict();

// PATCH /admin/users/:id/ban
export const banUserBody = z
  .object({
    banned: z.boolean(),
    reason: z.string().trim().max(300).optional(),
  })
  .strict();

// PATCH /admin/missions/:id/visibility
export const missionVisibilityBody = z.object({ hidden: z.boolean() }).strict();
