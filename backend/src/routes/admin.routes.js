/**
 * routes/admin.routes.js — /api/admin: moderation. Admins only.
 *
 * Connects to: middlewares/auth.js (requireUser + requireAdmin), middlewares/validate.js,
 * validators/admin.validator.js, validators/common.validator.js,
 * controllers/admin.controller.js.
 */
import { Router } from "express";
import { requireUser, requireAdmin } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import { idParams } from "../validators/common.validator.js";
import {
  listReportsQuery,
  resolveReportBody,
  banUserBody,
  missionVisibilityBody,
} from "../validators/admin.validator.js";
import * as admin from "../controllers/admin.controller.js";

const router = Router();

// Order matters: who are you → are you allowed.
router.use(requireUser, requireAdmin);

const params = { params: idParams };
router.get("/stats", admin.getDashboardStats);
router.get("/reports", validate({ query: listReportsQuery }), admin.listReports);
router.patch("/reports/:id", validate({ ...params, body: resolveReportBody }), admin.resolveReport);
router.patch("/users/:id/ban", validate({ ...params, body: banUserBody }), admin.setUserBan);
router.patch(
  "/missions/:id/visibility",
  validate({ ...params, body: missionVisibilityBody }),
  admin.setMissionVisibility
);

export default router;
