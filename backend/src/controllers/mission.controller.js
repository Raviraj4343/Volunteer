/**
 * controllers/mission.controller.js — HTTP layer for missions.
 * A controller should be SHORT: read validated input → call a service → send a response.
 * No database queries here — those live in services/mission.service.js.
 *
 * Connects to: services/mission.service.js, utils/apiResponse.js, utils/pagination.js.
 * Used by: routes/mission.routes.js.
 *
 * Inputs come from middlewares/validate.js → req.validated.{params,query,body}
 * The user comes from middlewares/auth.js → req.user
 */
import * as missionService from "../services/mission.service.js";
import { sendSuccess, sendCreated } from "../utils/apiResponse.js";
import { getPagination } from "../utils/pagination.js";
import { parseOrigin } from "../utils/geo.js";

// GET /api/missions
export async function listMissions(req, res) {
  const query = req.validated.query;
  const result = await missionService.listMissions({ ...query, ...getPagination(query) }, req.user);
  // The frontend reads data.items and data.total (see frontend HomePage.jsx).
  sendSuccess(res, { items: result.items, total: result.total }, { meta: result.meta });
}

// GET /api/missions/:id
export async function getMission(req, res) {
  const mission = await missionService.getMissionById(
    req.validated.params.id,
    req.user,
    parseOrigin(req.validated.query)
  );
  sendSuccess(res, mission);
}

// POST /api/missions
export async function createMission(req, res) {
  const mission = await missionService.createMission(req.validated.body, req.user);
  sendCreated(res, mission, "Mission created");
}

// PATCH /api/missions/:id
export async function updateMission(req, res) {
  const mission = await missionService.updateMission(req.validated.params.id, req.validated.body, req.user);
  sendSuccess(res, mission, { message: "Mission updated" });
}

// DELETE /api/missions/:id  (cancels — doesn't hard-delete)
export async function cancelMission(req, res) {
  const mission = await missionService.cancelMission(
    req.validated.params.id,
    req.user,
    req.validated.body?.reason
  );
  sendSuccess(res, mission, { message: "Mission cancelled" });
}

/** Tells everyone viewing this mission that the member count changed (once Socket.io is on in Step 5). */
function broadcastMembers(req, mission) {
  req.app.get("io")?.to(`mission:${mission.id}`).emit("mission:updated", {
    id: mission.id,
    membersCount: mission.membersCount,
    spotsLeft: mission.spotsLeft,
  });
}

// POST /api/missions/:id/join
export async function joinMission(req, res) {
  const mission = await missionService.joinMission(req.validated.params.id, req.user);
  broadcastMembers(req, mission);
  sendSuccess(res, mission, { message: "You're in!" });
}

// POST /api/missions/:id/leave
export async function leaveMission(req, res) {
  const mission = await missionService.leaveMission(req.validated.params.id, req.user);
  // Kick this user's open tabs out of the chat room so they stop receiving its messages.
  req.app.get("io")?.in(`user:${req.user._id}`).socketsLeave(`mission:${mission.id}`);
  broadcastMembers(req, mission);
  sendSuccess(res, mission, { message: "You've left the mission." });
}

// POST /api/missions/:id/check-in
export async function checkIn(req, res) {
  const mission = await missionService.checkIn(req.validated.params.id, req.user, req.validated.body);
  sendSuccess(res, mission, { message: "Checked in. Thank you for showing up!" });
}

// GET /api/missions/mine?scope=upcoming|past
export async function listMyMissions(req, res) {
  const query = req.validated.query;
  const result = await missionService.listMyMissions(req.user, { ...query, ...getPagination(query) });
  sendSuccess(res, { items: result.items, total: result.total }, { meta: result.meta });
}
