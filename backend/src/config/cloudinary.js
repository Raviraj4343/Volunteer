/**
 * config/cloudinary.js — configures the Cloudinary SDK once.
 *
 * Connects to: config/env.js (keys), services/upload.service.js (uses `cloudinary`
 * to upload/delete images).
 */
import { v2 as cloudinary } from "cloudinary";
import { env } from "./env.js";

// Runs once, the first time this file is imported.
cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
  secure: true, // https URLs
});

export { cloudinary };
