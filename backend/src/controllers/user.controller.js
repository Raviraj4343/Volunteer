/**
 * controllers/user.controller.js — HTTP layer for profiles, impact stats and blocking.
 *
 * Connects to: services/user.service.js, services/rating.service.js, utils/apiResponse.js.
 * Used by: routes/user.routes.js.
 */
import * as userService from "../services/user.service.js";
import * as ratingService from "../services/rating.service.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { getPagination } from "../utils/pagination.js";

// GET /api/users/me
export async function getMe(req, res) {
  const me = await userService.getMe(req.user._id);
  sendSuccess(res, me);
}

// PATCH /api/users/me
export async function updateMe(req, res) {
  const me = await userService.updateMe(req.user._id, req.validated.body);
  sendSuccess(res, me, { message: "Profile updated" });
}

// GET /api/users/me/stats
export async function getMyStats(req, res) {
  sendSuccess(res, await userService.getImpactStats(req.user._id));
}

// GET /api/users/:id
export async function getUser(req, res) {
  sendSuccess(res, await userService.getPublicProfile(req.validated.params.id, req.user._id));
}

// GET /api/users/:id/ratings?page=&limit=
export async function getUserRatings(req, res) {
  const { items, meta } = await ratingService.getRatingsForUser(
    req.validated.params.id,
    getPagination(req.validated.query)
  );
  sendSuccess(res, items, { meta });
}

// POST /api/users/:id/block     (frontend: BlockUserDialog)
export async function blockUser(req, res) {
  await userService.blockUser(req.user._id, req.validated.params.id);
  sendSuccess(res, { ok: true }, { message: "User blocked" });
}

// DELETE /api/users/:id/block
export async function unblockUser(req, res) {
  await userService.unblockUser(req.user._id, req.validated.params.id);
  sendSuccess(res, { ok: true }, { message: "User unblocked" });
}
