/**
 * routes/upload.routes.js — /api/uploads: image uploads to Cloudinary.
 *
 * Connects to: middlewares/auth.js, middlewares/rateLimiter.js,
 * middlewares/upload.js (multer), controllers/upload.controller.js.
 */
import { Router } from "express";
import { requireUser } from "../middlewares/auth.js";
import { uploadLimiter } from "../middlewares/rateLimiter.js";
import { uploadImage as parseImage } from "../middlewares/upload.js";
import * as uploads from "../controllers/upload.controller.js";

const router = Router();

router.use(requireUser);

// Test in Postman: Body → form-data → key "image" (type: File).
router.post("/image", uploadLimiter, parseImage, uploads.uploadImage);

export default router;
