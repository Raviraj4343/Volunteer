/**
 * routes/chat.routes.js — REST endpoints for chat (history + delete).
 * Live messages go through Socket.io instead — see sockets/chat.socket.js.
 *
 * Connects to: middlewares/auth.js, middlewares/validate.js,
 * validators/chat.validator.js, validators/common.validator.js,
 * controllers/chat.controller.js. Mounted in routes/index.js.
 */
import { Router } from "express";
import { requireUser } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import { idParams } from "../validators/common.validator.js";
import { messageHistoryQuery } from "../validators/chat.validator.js";
import * as chat from "../controllers/chat.controller.js";

// Two small routers, so each route exists on exactly one path:
//   mounted on /missions → GET    /api/missions/:id/messages
//   mounted on /messages → DELETE /api/messages/:id
const router = Router();
router.get(
  "/:id/messages",
  requireUser,
  validate({ params: idParams, query: messageHistoryQuery }),
  chat.getMessages
);

export const messageRoutes = Router();
messageRoutes.delete("/:id", requireUser, validate({ params: idParams }), chat.deleteMessage);

export default router;
