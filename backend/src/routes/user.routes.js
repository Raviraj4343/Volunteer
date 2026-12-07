/**
 * routes/user.routes.js — /api/users: my profile, impact stats, public profiles, blocking.
 *
 * Connects to: middlewares/auth.js, middlewares/validate.js,
 * validators/user.validator.js, controllers/user.controller.js.
 * Frontend already calls: POST /users/:id/block (BlockUserDialog.jsx)
 */
import { Router } from "express";
import { requireUser } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import { userIdParams, updateMeBody } from "../validators/user.validator.js";
import { paginationQuery } from "../validators/common.validator.js";
import * as users from "../controllers/user.controller.js";

const router = Router();

router.use(requireUser);

// "/me" routes BEFORE "/:id" routes, or "me" would be read as an id.
router.get("/me", users.getMe);
router.patch("/me", validate({ body: updateMeBody }), users.updateMe);
router.get("/me/stats", users.getMyStats);

const params = { params: userIdParams };
router.get("/:id", validate(params), users.getUser);
router.get("/:id/ratings", validate({ ...params, query: paginationQuery }), users.getUserRatings);
router.post("/:id/block", validate(params), users.blockUser);
router.delete("/:id/block", validate(params), users.unblockUser);

export default router;
