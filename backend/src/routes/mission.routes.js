/**
 * routes/mission.routes.js — URL → middleware → controller for /api/missions.
 *
 * Connects to: middlewares/auth.js, middlewares/validate.js, middlewares/rateLimiter.js,
 * validators/mission.validator.js, validators/rating.validator.js,
 * controllers/mission.controller.js, controllers/rating.controller.js.
 *
 * Endpoints the frontend already calls (frontend/src/services/api/index.js):
 *   GET  /missions           POST /missions
 *   GET  /missions/:id       POST /missions/:id/join     POST /missions/:id/leave
 */
import { Router } from "express";
import { requireUser } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import { writeLimiter } from "../middlewares/rateLimiter.js";
import {
  listMissionsQuery,
  missionIdParams,
  missionDetailsQuery,
  myMissionsQuery,
  createMissionBody,
  updateMissionBody,
  cancelMissionBody,
  checkInBody,
} from "../validators/mission.validator.js";
import { submitRatingsBody } from "../validators/rating.validator.js";
import * as missions from "../controllers/mission.controller.js";
import * as ratings from "../controllers/rating.controller.js";

const router = Router();

// Every mission route needs a signed-in user.
router.use(requireUser);

const params = { params: missionIdParams };

// ORDER MATTERS: "/mine" goes BEFORE "/:id", or Express would treat "mine" as an id.
router.get("/", validate({ query: listMissionsQuery }), missions.listMissions);
router.get("/mine", validate({ query: myMissionsQuery }), missions.listMyMissions);
router.get("/:id", validate({ ...params, query: missionDetailsQuery }), missions.getMission);

router.post("/", writeLimiter, validate({ body: createMissionBody }), missions.createMission);
router.patch("/:id", validate({ ...params, body: updateMissionBody }), missions.updateMission);
router.delete("/:id", validate({ ...params, body: cancelMissionBody }), missions.cancelMission);

router.post("/:id/join", validate(params), missions.joinMission);
router.post("/:id/leave", validate(params), missions.leaveMission);

// TODO (Step 6): add these once their services are written. Registering a route
// whose controller never responds makes the request hang.
//   POST   /:id/check-in   → validate({ ...params, body: checkInBody }), missions.checkIn
//   POST   /:id/ratings    → validate({ ...params, body: submitRatingsBody }), ratings.submitRatings

export default router;
