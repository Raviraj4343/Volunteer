/**
 * controllers/study.controller.js — HTTP layer for the study-mate finder.
 *
 * Connects to: services/study.service.js, utils/apiResponse.js, utils/pagination.js.
 * Used by: routes/study.routes.js.
 */
import * as studyService from "../services/study.service.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { getPagination } from "../utils/pagination.js";

// GET /api/study/profile
export async function getMyProfile(req, res) {
  // data may be null: that's fine, the frontend shows "set up your profile".
  sendSuccess(res, await studyService.getMyStudyProfile(req.user._id));
}

// PUT /api/study/profile
export async function upsertMyProfile(req, res) {
  const profile = await studyService.upsertStudyProfile(req.user._id, req.validated.body);
  sendSuccess(res, profile, { message: "Study profile saved" });
}

// GET /api/study/matches
export async function getMatches(req, res) {
  const query = req.validated.query;
  const result = await studyService.findMatches(req.user._id, { ...query, ...getPagination(query) });
  sendSuccess(res, result.items, { meta: result.meta });
}
