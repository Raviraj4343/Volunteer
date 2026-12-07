/**
 * controllers/admin.controller.js — moderation tools (admins only).
 *
 * Connects to: services/report.service.js, models/Mission.js (hide/unhide),
 * utils/apiResponse.js, utils/pagination.js.
 * Used by: routes/admin.routes.js (protected by requireUser + requireAdmin).
 */
import * as reportService from "../services/report.service.js";
import { Mission } from "../models/Mission.js";
import { User } from "../models/User.js";
import { Report } from "../models/Report.js";
import { ApiError } from "../utils/ApiError.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { getPagination } from "../utils/pagination.js";

// GET /api/admin/reports?status=open
export async function listReports(req, res) {
  const query = req.validated.query;
  const { items, meta } = await reportService.listReports({ status: query.status, ...getPagination(query) });
  sendSuccess(res, items, { meta });
}

// PATCH /api/admin/reports/:id
export async function resolveReport(req, res) {
  const result = await reportService.resolveReport(req.validated.params.id, req.user, req.validated.body);
  sendSuccess(res, result, { message: "Report updated" });
}

// PATCH /api/admin/users/:id/ban
export async function setUserBan(req, res) {
  const result = await reportService.setUserBan(req.validated.params.id, req.validated.body.banned, req.user);
  sendSuccess(res, result, { message: result.isBanned ? "User banned" : "User unbanned" });
}

// PATCH /api/admin/missions/:id/visibility
export async function setMissionVisibility(req, res) {
  // The one place a controller touches a model directly: it's a one-liner.
  const { hidden } = req.validated.body;
  const result = await Mission.updateOne({ _id: req.validated.params.id }, { isHidden: hidden });
  if (!result.matchedCount) throw ApiError.notFound("Mission not found");
  sendSuccess(res, { id: req.validated.params.id, isHidden: hidden });
}

// GET /api/admin/stats
export async function getDashboardStats(req, res) {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [users, bannedUsers, missionsThisWeek, upcomingMissions, openReports] = await Promise.all([
    User.estimatedDocumentCount(), // instant: reads collection metadata
    User.countDocuments({ isBanned: true }),
    Mission.countDocuments({ createdAt: { $gte: weekAgo } }),
    Mission.countDocuments({ status: "upcoming", startsAt: { $gte: new Date() } }),
    Report.countDocuments({ status: "open" }),
  ]);
  sendSuccess(res, { users, bannedUsers, missionsThisWeek, upcomingMissions, openReports });
}
